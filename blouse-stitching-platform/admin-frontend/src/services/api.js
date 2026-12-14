import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'https://ammaji-backend.onrender.com/api',
  timeout: 65000,
});

let inFlightCount = 0;
let wakeTimer = null;
let wakeVisible = false;
let hasServerRespondedOnce = false;

const emitWakeState = (active) => {
  if (wakeVisible === active || typeof window === 'undefined') return;
  wakeVisible = active;
  window.dispatchEvent(new CustomEvent('admin-api:waking', { detail: { active } }));
};

const trackRequestStart = () => {
  inFlightCount += 1;
  if (!hasServerRespondedOnce && !wakeTimer && typeof window !== 'undefined') {
    wakeTimer = window.setTimeout(() => {
      if (inFlightCount > 0 && !hasServerRespondedOnce) {
        emitWakeState(true);
      }
    }, 2500);
  }
};

const trackRequestEnd = (succeeded) => {
  inFlightCount = Math.max(0, inFlightCount - 1);
  if (succeeded) {
    hasServerRespondedOnce = true;
  }
  if (inFlightCount === 0 || succeeded) {
    if (wakeTimer) {
      window.clearTimeout(wakeTimer);
      wakeTimer = null;
    }
    emitWakeState(false);
  }
};

const shouldRetryColdStart = (error) => {
  const cfg = error?.config;
  if (!cfg || (cfg._retryCount || 0) >= 2) return false;
  const method = (cfg.method || 'get').toLowerCase();
  if (method !== 'get') return false;
  const status = error?.response?.status;
  return !error?.response || status === 502 || status === 503 || status === 504 || error?.code === 'ECONNABORTED';
};

// Request interceptor to add JWT token from sessionStorage
api.interceptors.request.use(
  (config) => {
    if (!config.skipWakeTrack) {
      trackRequestStart();
    }
    const token = sessionStorage.getItem('adminToken');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    trackRequestEnd(false);
    return Promise.reject(error);
  }
);

// Response interceptor: retry cold starts and auto-logout on 401 Unauthorized
api.interceptors.response.use(
  (response) => {
    if (!response.config?.skipWakeTrack) {
      trackRequestEnd(true);
    }
    return response;
  },
  async (error) => {
    if (!error?.config?.skipWakeTrack) {
      trackRequestEnd(Boolean(error?.response));
    }

    if (shouldRetryColdStart(error)) {
      const cfg = error.config;
      cfg._retryCount = (cfg._retryCount || 0) + 1;
      await new Promise((r) => setTimeout(r, cfg._retryCount * 2000));
      return api.request(cfg);
    }

    if (error.response && error.response.status === 401) {
      sessionStorage.removeItem('adminToken');
      sessionStorage.removeItem('adminUser');
    }
    return Promise.reject(error);
  }
);

let lastPingAt = 0;
export const prewarmBackend = (force = false) => {
  const now = Date.now();
  if (!force && now - lastPingAt < 60000) return;
  lastPingAt = now;
  try {
    api.get('/ping', { timeout: 60000, skipWakeTrack: true }).catch(() => {});
  } catch (e) {}
};

if (typeof window !== 'undefined') {
  prewarmBackend(true);
  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      prewarmBackend();
    }
  }, 4 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      prewarmBackend();
    }
  });
}

export default api;
