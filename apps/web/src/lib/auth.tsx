import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import type { AdminUserDTO, LoginResponseDTO } from '@quiz/shared';
import { api, setUnauthorizedHandler, tokenStorage } from './api';

interface AuthContextValue {
  token: string | null;
  signIn: (response: LoginResponseDTO) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState(() => tokenStorage.get());

  const signIn = useCallback(
    (response: LoginResponseDTO) => {
      tokenStorage.set(response.token);
      queryClient.setQueryData(['me'], response.user);
      setToken(response.token);
    },
    [queryClient],
  );

  const signOut = useCallback(() => {
    tokenStorage.clear();
    setToken(null);
    // Limpa os dados do admin do cache: nada de leads "sobrando" na memória.
    queryClient.removeQueries({ queryKey: ['admin'] });
    queryClient.removeQueries({ queryKey: ['me'] });
  }, [queryClient]);

  // Qualquer 401 numa rota autenticada (token expirou) derruba a sessão.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (tokenStorage.get()) toast.info('Sua sessão expirou. Entre novamente.');
      signOut();
    });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  const value = useMemo(() => ({ token, signIn, signOut }), [token, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
  return ctx;
}

export function useMe() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ['me'],
    queryFn: () => api<AdminUserDTO>('/api/auth/me', { auth: true }),
    enabled: !!token,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

/**
 * Guarda de rota no front. É só conforto de navegação: a proteção de verdade
 * está no backend, que recusa (401) qualquer chamada /api/admin sem token válido.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const me = useMe();
  const location = useLocation();

  if (!token) return <Navigate to="/admin/login" replace state={{ from: location.pathname + location.search }} />;

  if (me.isPending) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-ink-muted" aria-label="Carregando" />
      </div>
    );
  }

  return <>{children}</>;
}
