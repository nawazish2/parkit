import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { User, AuthContextType } from '../types';
import api from '../api/axios';

const AuthContext = createContext<AuthContextType | null>(null);

function readStoredToken(): string | null {
  try {
    return localStorage.getItem('parkit_token');
  } catch {
    return null;
  }
}

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem('parkit_user');
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    localStorage.removeItem('parkit_user');
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Synchronous hydration prevents hard-refresh redirects to /login
  const [token, setToken] = useState<string | null>(() => readStoredToken());
  const [user, setUser] = useState<User | null>(() => readStoredUser());
  const [isHydrating, setIsHydrating] = useState<boolean>(() => Boolean(readStoredToken()));

  const syncProfile = useCallback(async () => {
    const activeToken = readStoredToken();
    if (!activeToken) {
      setIsHydrating(false);
      return;
    }
    try {
      const res = await api.get<User>('/auth/profile');
      setUser(res.data);
      localStorage.setItem('parkit_user', JSON.stringify(res.data));
    } catch {
      // Handled by interceptor if 401 refresh fails
    } finally {
      setIsHydrating(false);
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    api
      .get<User>('/auth/profile')
      .then((res) => {
        if (!active) return;
        setUser(res.data);
        localStorage.setItem('parkit_user', JSON.stringify(res.data));
      })
      .catch(() => {
        // Handled by interceptor if 401 refresh fails
      })
      .finally(() => {
        if (active) setIsHydrating(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    const onExpired = () => {
      setToken(null);
      setUser(null);
    };
    const onRefreshed = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.token) setToken(detail.token);
      if (detail?.user) setUser(detail.user);
    };
    window.addEventListener('parkit:auth-expired', onExpired);
    window.addEventListener('parkit:auth-refreshed', onRefreshed);
    return () => {
      window.removeEventListener('parkit:auth-expired', onExpired);
      window.removeEventListener('parkit:auth-refreshed', onRefreshed);
    };
  }, []);

  const login = useCallback((newToken: string, newUser: User) => {
    localStorage.setItem('parkit_token', newToken);
    localStorage.setItem('parkit_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    setIsHydrating(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local session regardless
    }
    localStorage.removeItem('parkit_token');
    localStorage.removeItem('parkit_user');
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        isHydrating,
        login,
        logout,
        syncProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
