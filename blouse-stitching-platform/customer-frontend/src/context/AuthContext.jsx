import { createContext, useState, useEffect } from 'react';
import api, { setManualLogout, getStoredToken, clearStoredSession } from '../services/api';

const readStoredUser = () => {
  try {
    return localStorage.getItem('user') || sessionStorage.getItem('user');
  } catch (e) {
    return sessionStorage.getItem('user');
  }
};

const writeStoredSession = (token, userJson) => {
  sessionStorage.setItem('token', token);
  sessionStorage.setItem('user', userJson);
  try {
    localStorage.setItem('token', token);
    localStorage.setItem('user', userJson);
  } catch (e) {}
};

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedUser = readStoredUser();
    const token = getStoredToken();
    
    if (storedUser && token) {
      try {
        setUser(JSON.parse(storedUser));
        writeStoredSession(token, storedUser);
      } catch (err) {
        clearStoredSession();
      }
    }
    setLoading(false);

    // Event listener for auth:logged_out dispatched from api.js interceptor
    const handleLoggedOut = () => {
      setUser(null);
    };
    window.addEventListener('auth:logged_out', handleLoggedOut);

    return () => {
      window.removeEventListener('auth:logged_out', handleLoggedOut);
    };
  }, []);

  const refreshUser = async () => {
    try {
      const token = getStoredToken();
      if (!token) {
        setUser(null);
        return null;
      }
      const res = await api.get('/auth/validate-session');
      // Abort sync if the user manually logged out while the request was in flight
      if (!getStoredToken()) return null;
      if (res.data?.user) {
        const nextJson = JSON.stringify(res.data.user);
        if (readStoredUser() !== nextJson) {
          writeStoredSession(token, nextJson);
          setUser(res.data.user);
        }
        return res.data.user;
      }
    } catch (err) {
      // If 401, the api.js interceptor automatically clears storage & redirects
    }
    return null;
  };

  // Initial + periodic session sync so user details always reflect backend DB
  const isLoggedIn = Boolean(user);
  useEffect(() => {
    if (!isLoggedIn) return;

    let isChecking = false;
    const verifySession = async () => {
      if (isChecking) return;
      isChecking = true;
      await refreshUser();
      isChecking = false;
    };

    // Sync immediately on login/mount and whenever returning to the tab
    verifySession();

    const onFocus = () => verifySession();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') verifySession();
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    const timer = setInterval(verifySession, 30000);

    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(timer);
    };
  }, [isLoggedIn]);

  const login = (token, userData) => {
    setManualLogout(false);
    sessionStorage.removeItem('logout_reason');
    writeStoredSession(token, JSON.stringify(userData));
    setUser(userData);
  };

  const logout = async () => {
    const token = getStoredToken();
    // Mark manual logout and clear client session immediately before navigating or awaiting network
    setManualLogout(true);
    clearStoredSession();
    setUser(null);

    try {
      if (token) {
        await api.post(
          '/auth/logout',
          {},
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }
    } catch (e) {
      // Ignore network/401 errors on manual logout
    } finally {
      setTimeout(() => setManualLogout(false), 2000);
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, refreshUser, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
