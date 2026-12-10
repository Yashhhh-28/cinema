import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, refreshSession, setSession, subscribeSession } from '../api/client';
import type { User } from '../api/types';

type Auth = {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    subscribeSession(setUser);
    refreshSession().finally(() => setReady(true));
    // access tokens last 15 min; renew a little before
    const t = setInterval(() => refreshSession(), 13 * 60 * 1000);
    return () => clearInterval(t);
  }, []);

  const start = async (path: string, body: object) => {
    const { data } = await api<{ data: { user: User; accessToken: string } }>(path, { method: 'POST', body });
    setSession(data);
    return data.user;
  };

  const value: Auth = {
    user,
    ready,
    login: (email, password) => start('/auth/login', { email, password }),
    register: (name, email, password) => start('/auth/register', { name, email, password }),
    logout: async () => {
      await api('/auth/logout', { method: 'POST' }).catch(() => {});
      setSession(null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
};
