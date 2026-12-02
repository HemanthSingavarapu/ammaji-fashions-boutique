import { createContext, useState, useEffect, useRef } from 'react';
import api, { setManualLogout } from '../services/api';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const channelRef = useRef(null);

  useEffect(() => {
    // Cross-tab broadcast channel for instant multi-tab sync in the same browser
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const bc = new BroadcastChannel('ammaji_auth_sync');
        bc.onmessage = (event) => {
          if (event.data?.type === 'FORCE_LOGOUT_EVENT') {
            sessionStorage.removeItem('token');
            sessionStorage.removeItem('user');
            try {
              localStorage.removeItem('token');
              localStorage.removeItem('user');
            } catch (e) {}
            setUser(null);
            if (window.location.pathname !== '/login') {
              sessionStorage.setItem(
                'logout_reason',
                'You were logged out because you signed in from another device or terminated active sessions.'
              );
              window.location.href = '/login?reason=session_terminated';
            }
          }
        };
        channelRef.current = bc;
      } catch (e) {}
    }

    // Read session-only storage
    const storedUser = sessionStorage.getItem('user');
    const token = sessionStorage.getItem('token');
    
    if (storedUser && token) {
      try {
        setUser(JSON.parse(storedUser));
      } catch (err) {
        sessionStorage.removeItem('user');
        sessionStorage.removeItem('token');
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
      if (channelRef.current) {
        try {
          channelRef.current.close();
        } catch (e) {}
      }
    };
  }, []);

  const refreshUser = async () => {
    try {
      const token = sessionStorage.getItem('token');
      if (!token) {
        setUser(null);
        return null;
      }
      const res = await api.get('/auth/validate-session');
      // Abort sync if the user manually logged out while the request was in flight
      if (!sessionStorage.getItem('token')) return null;
      if (res.data?.user) {
        const nextJson = JSON.stringify(res.data.user);
        if (sessionStorage.getItem('user') !== nextJson) {
          sessionStorage.setItem('user', nextJson);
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

  const login = (token, userData, isForceLogout = false) => {
    setManualLogout(false);
    sessionStorage.removeItem('logout_reason');
    sessionStorage.setItem('token', token);
    sessionStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);

    // If force logout was performed, broadcast to other tabs to immediately exit
    if (isForceLogout && channelRef.current) {
      try {
        channelRef.current.postMessage({ type: 'FORCE_LOGOUT_EVENT' });
      } catch (e) {}
    }
  };

  const logout = async () => {
    const token = sessionStorage.getItem('token');
    // Mark manual logout and clear client session immediately before navigating or awaiting network
    setManualLogout(true);
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    sessionStorage.removeItem('logout_reason');
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    } catch (e) {}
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
