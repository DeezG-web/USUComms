import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { TOKEN_STORAGE_KEY } from '../api/axios';

const AuthContext = createContext(null);

const DEFAULT_ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [user, setUser] = useState(null);
  const [iceServers, setIceServers] = useState(DEFAULT_ICE_SERVERS);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const persistAuth = useCallback((nextToken, nextUser, nextIceServers) => {
    if (nextToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      setToken(nextToken);
    }
    if (nextUser) {
      setUser(nextUser);
    }
    if (Array.isArray(nextIceServers) && nextIceServers.length > 0) {
      setIceServers(nextIceServers);
    }
  }, []);

  const clearAuth = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken('');
    setUser(null);
  }, []);

  const refreshMe = useCallback(async () => {
    const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!savedToken) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const { data } = await api.get('/auth/me');
      if (data?.ok && data.user) {
        setUser(data.user);
        if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
          setIceServers(data.iceServers);
        }
        return data.user;
      }
      clearAuth();
      return null;
    } catch {
      clearAuth();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearAuth]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = useCallback(
    async ({ email, password }) => {
      const { data } = await api.post('/auth/login', { email, password });
      if (data?.ok && data.token && data.user) {
        persistAuth(data.token, data.user, data.iceServers);
      }
      return data;
    },
    [persistAuth]
  );

  const register = useCallback(
    async (payload) => {
      const { data } = await api.post('/auth/register', payload);
      if (data?.ok && data.token && data.user) {
        persistAuth(data.token, data.user, data.iceServers);
      }
      return data;
    },
    [persistAuth]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Tetap lanjut bersihkan sesi lokal walau request gagal
    } finally {
      clearAuth();
    }
  }, [clearAuth]);

  const updateProfile = useCallback(async (payload) => {
    const { data } = await api.patch('/profile', payload);
    if (data?.ok && data.user) {
      setUser(data.user);
    }
    return data;
  }, []);

  const updateSettings = useCallback(async (payload) => {
    const { data } = await api.put('/settings', payload);
    if (data?.ok && data.preferences) {
      setUser((prev) =>
        prev ? { ...prev, preferences: { ...prev.preferences, ...data.preferences } } : prev
      );
    }
    return data;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        iceServers,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        updateProfile,
        updateSettings,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
