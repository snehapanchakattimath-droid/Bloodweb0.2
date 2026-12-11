import { createContext, useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { authService } from '../services';
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../services/api';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [forbiddenError, setForbiddenError] = useState('');

  const refreshMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setProfile(null);
      setForbiddenError('');
      setLoading(false);
      return;
    }

    try {
      const data = await authService.getMe();
      setUser(data.user);
      setProfile(data.profile);
      setForbiddenError('');
    } catch {
      clearStoredToken();
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  // Clear stale 403 banner when navigating
  useEffect(() => {
    setForbiddenError('');
  }, [location.pathname]);

  // Keep auth state strictly isolated per browser tab/session; handle 401 and 403 events
  useEffect(() => {
    const handleUnauthorized = (event) => {
      const url = event?.detail?.url || '';
      clearStoredToken();
      setUser(null);
      setProfile(null);
      setForbiddenError('');
      const isAuthAction = url.includes('/auth/login') || url.includes('/auth/register');
      if (!isAuthAction && location.pathname !== '/login') {
        navigate('/login', { state: { from: location }, replace: true });
      }
    };

    const handleForbidden = (event) => {
      const msg = event?.detail?.message;
      if (msg) setForbiddenError(msg);
    };

    window.addEventListener('bloodweb:unauthorized', handleUnauthorized);
    window.addEventListener('bloodweb:forbidden', handleForbidden);
    return () => {
      window.removeEventListener('bloodweb:unauthorized', handleUnauthorized);
      window.removeEventListener('bloodweb:forbidden', handleForbidden);
    };
  }, [location, navigate]);

  const login = async (credentials) => {
    const data = await authService.login(credentials);
    if (data.token) {
      setStoredToken(data.token);
    }
    setForbiddenError('');
    setUser(data.user);
    await refreshMe();
    return data.user;
  };

  const register = async (payload) => {
    const data = await authService.register(payload);
    if (data.token) {
      setStoredToken(data.token);
    }
    setForbiddenError('');
    setUser(data.user);
    await refreshMe();
    return data.user;
  };

  const logout = async () => {
    try {
      await authService.logout();
    } finally {
      clearStoredToken();
      setForbiddenError('');
      setUser(null);
      setProfile(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAuthenticated: Boolean(user),
        forbiddenError,
        clearForbiddenError: () => setForbiddenError(''),
        login,
        register,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
