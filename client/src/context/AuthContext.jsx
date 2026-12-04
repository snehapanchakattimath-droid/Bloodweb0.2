import { createContext, useCallback, useEffect, useState } from 'react';
import { authService } from '../services';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const data = await authService.getMe();
      setUser(data.user);
      setProfile(data.profile);
    } catch {
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (credentials) => {
    const data = await authService.login(credentials);
    if (data.token) {
      sessionStorage.setItem('bloodweb_token', data.token);
    }
    setUser(data.user);
    await refreshMe();
    return data.user;
  };

  const register = async (payload) => {
    const data = await authService.register(payload);
    if (data.token) {
      sessionStorage.setItem('bloodweb_token', data.token);
    }
    setUser(data.user);
    await refreshMe();
    return data.user;
  };

  const logout = async () => {
    try {
      await authService.logout();
    } finally {
      sessionStorage.removeItem('bloodweb_token');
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
