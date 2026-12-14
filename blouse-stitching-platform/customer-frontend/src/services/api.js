import axios from 'axios';

let isManualLogout = false;

export const setManualLogout = (value) => {
  isManualLogout = Boolean(value);
};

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
  window.dispatchEvent(new CustomEvent('api:waking', { detail: { active } }));
};

const trackRequestStart = () => {
  inFlightCount += 1;
  if (!hasServerRespondedOnce && !wakeTimer && typeof window !== 'undefined') {
    wakeTimer = window.setTimeout(() => {
      if (inFlightCount > 0 && !hasServerRespondedOnce) {
        emitWakeState(true);
      }
    }, 2800);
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

// Safe token read/clear across localStorage and sessionStorage
export const getStoredToken = () => {
  try {
    return localStorage.getItem('token') || sessionStorage.getItem('token');
  } catch (e) {
    return sessionStorage.getItem('token');
  }
};

export const clearStoredSession = () => {
  sessionStorage.removeItem('token');
  sessionStorage.removeItem('user');
  sessionStorage.removeItem('logout_reason');
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  } catch (e) {}
};

// Request interceptor to add JWT token
api.interceptors.request.use(
  (config) => {
    if (!config.skipWakeTrack) {
      trackRequestStart();
    }
    const token = getStoredToken();
    if (token && !config.headers?.['Authorization']) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    trackRequestEnd(false);
    return Promise.reject(error);
  }
);

const shouldRetryColdStart = (error) => {
  const cfg = error?.config;
  if (!cfg || (cfg._retryCount || 0) >= 2) return false;
  const method = (cfg.method || 'get').toLowerCase();
  if (method !== 'get') return false;
  const status = error?.response?.status;
  return !error?.response || status === 502 || status === 503 || status === 504 || error?.code === 'ECONNABORTED';
};

// Response interceptor: auto-retry cold-start failures & handle 401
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
      const delayMs = cfg._retryCount * 2000;
      await new Promise((r) => setTimeout(r, delayMs));
      return api.request(cfg);
    }

    if (error.response && error.response.status === 401) {
      const url = error.config?.url || '';
      const isAuthEndpoint =
        url.includes('/auth/login') ||
        url.includes('/auth/register') ||
        url.includes('/auth/logout');
      const hasActiveSession = Boolean(getStoredToken());

      // Do NOT trigger session redirect for auth endpoints, manual logouts, or already-cleared sessions
      if (!isAuthEndpoint && !isManualLogout && hasActiveSession) {
        clearStoredSession();

        // Notify in-memory context
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('auth:logged_out', {
              detail: error.response?.data?.detail || 'Session expired. Please sign in again.'
            })
          );

          // Only redirect if not already on login or register page
          const path = window.location.pathname;
          if (path !== '/login' && path !== '/register') {
            window.location.href = '/login';
          }
        }
      }
    }
    return Promise.reject(error);
  }
);

// Prewarm / keep-alive helper so Render container stays warm while tab is active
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
