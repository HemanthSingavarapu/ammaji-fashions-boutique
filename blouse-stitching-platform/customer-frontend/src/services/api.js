import axios from 'axios';

let isManualLogout = false;

export const setManualLogout = (value) => {
  isManualLogout = Boolean(value);
};

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'https://ammaji-backend.onrender.com/api',
  timeout: 15000,
});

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
    const token = getStoredToken();
    if (token && !config.headers?.['Authorization']) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: automatically logout on 401 Unauthorized
api.interceptors.response.use(
  (response) => response,
  (error) => {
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

// Prewarm / keep-alive helper for snappy server response
export const prewarmBackend = () => {
  try {
    api.get('/ping', { timeout: 8000 }).catch(() => {});
  } catch (e) {}
};

// Immediate background ping on module load so backend is awake before user submits
if (typeof window !== 'undefined') {
  setTimeout(prewarmBackend, 200);
}

export default api;
