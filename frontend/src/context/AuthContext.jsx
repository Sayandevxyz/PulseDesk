import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { TOKEN_STORAGE_KEY } from '../services/api';
import * as authApi from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [initializing, setInitializing] = useState(Boolean(token));

  const persistSession = useCallback((nextUser, nextToken) => {
    setUser(nextUser);
    setToken(nextToken);
    try {
      if (nextToken) {
        localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      } else {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const logout = useCallback(() => {
    persistSession(null, null);
  }, [persistSession]);

  useEffect(() => {
    let active = true;

    async function hydrateUser() {
      if (!token) {
        setInitializing(false);
        return;
      }

      try {
        const currentUser = await authApi.getMe();
        if (active) {
          setUser(currentUser);
        }
      } catch {
        if (active) {
          persistSession(null, null);
        }
      } finally {
        if (active) {
          setInitializing(false);
        }
      }
    }

    hydrateUser();
    return () => {
      active = false;
    };
  }, [token, persistSession]);

  useEffect(() => {
    const handleUnauthorized = () => logout();
    window.addEventListener('pulsedesk:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('pulsedesk:unauthorized', handleUnauthorized);
  }, [logout]);

  const login = useCallback(
    async (credentials) => {
      const result = await authApi.login(credentials);
      persistSession(result.user, result.token);
      return result.user;
    },
    [persistSession]
  );

  const register = useCallback(
    async (payload) => {
      const result = await authApi.register(payload);
      persistSession(result.user, result.token);
      return result.user;
    },
    [persistSession]
  );

  const value = useMemo(
    () => ({
      user,
      token,
      initializing,
      isAuthenticated: Boolean(user && token),
      login,
      register,
      logout,
    }),
    [user, token, initializing, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
