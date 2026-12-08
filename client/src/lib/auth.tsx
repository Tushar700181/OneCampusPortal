import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { api, ApiError } from './api';
import type { User } from './types';

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return (await api.get<{ user: User }>('/auth/me')).user;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });

  const setUser = useCallback((user: User) => qc.setQueryData(['me'], user), [qc]);

  // Swap the signed-in user and drop everything cached for the previous one.
  // (queryClient.clear() would also detach the live ['me'] observer, leaving the old user on screen.)
  const switchUser = useCallback(
    (user: User | null) => {
      qc.setQueryData(['me'], user);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
    },
    [qc],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const { user } = await api.post<{ user: User }>('/auth/login', { email, password });
      switchUser(user);
      return user;
    },
    [switchUser],
  );

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => undefined);
    switchUser(null);
  }, [switchUser]);

  const value = useMemo(() => ({ user: data ?? null, loading: isLoading, login, logout, setUser }), [data, isLoading, login, logout, setUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useUser() {
  const { user } = useAuth();
  if (!user) throw new Error('No signed-in user');
  return user;
}
