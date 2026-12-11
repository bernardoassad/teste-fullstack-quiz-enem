import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import type { AdminUserDTO, LoginResponseDTO } from '@quiz/shared';
import { api, ApiError, setUnauthorizedHandler } from './api';

/**
 * Sessão do admin baseada em cookie httpOnly.
 * O front não guarda token nenhum: "estou logado?" é perguntado à API
 * (GET /api/auth/me), e o navegador manda o cookie sozinho.
 */

const ME_KEY = ['me'] as const;

interface AuthContextValue {
  signIn: (response: LoginResponseDTO) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const clearSession = useCallback(() => {
    queryClient.setQueryData(ME_KEY, null);
    // Limpa os dados do admin do cache: nada de leads "sobrando" na memória.
    queryClient.removeQueries({ queryKey: ['admin'] });
  }, [queryClient]);

  const signIn = useCallback(
    // O cookie já foi gravado pela resposta do login; aqui só guardamos quem entrou.
    (response: LoginResponseDTO) => queryClient.setQueryData(ME_KEY, response.user),
    [queryClient],
  );

  const signOut = useCallback(async () => {
    // Só a API consegue apagar um cookie httpOnly.
    await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    clearSession();
  }, [clearSession]);

  // Uma rota do admin respondeu 401 (a sessão expirou): volta para o login.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (queryClient.getQueryData(ME_KEY)) toast.info('Sua sessão expirou. Entre novamente.');
      clearSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession, queryClient]);

  const value = useMemo(() => ({ signIn, signOut }), [signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
  return ctx;
}

/** Quem está logado, ou `null` se ninguém. 401 aqui não é erro: só quer dizer "deslogado". */
export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: async ({ signal }): Promise<AdminUserDTO | null> => {
      try {
        return await api<AdminUserDTO>('/api/auth/me', { signal });
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

/**
 * Guarda de rota no front. É só conforto de navegação: a proteção de verdade
 * está no backend, que recusa (401) qualquer chamada /api/admin sem sessão válida.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const me = useMe();
  const location = useLocation();

  if (me.isPending) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-ink-muted" aria-label="Carregando" />
      </div>
    );
  }

  if (!me.data) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return <>{children}</>;
}
