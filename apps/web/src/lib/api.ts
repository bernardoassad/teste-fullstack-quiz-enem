import type { ApiErrorDTO } from '@quiz/shared';

const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

/** Erro vindo da API, com status e (se houver) erros por campo. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, string[]>,
  ) {
    super(message);
  }
}

/**
 * Sessão do admin: o token fica num cookie httpOnly que o próprio navegador
 * guarda e envia. Este código nunca vê o token (de propósito: um script
 * malicioso na página também não veria).
 */

/** Chamado quando uma rota do admin responde 401 (o AuthProvider registra). */
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (handler: (() => void) | null) => {
  onUnauthorized = handler;
};

interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  /** Rota do admin: se responder 401, a sessão é encerrada no front. */
  auth?: boolean;
  signal?: AbortSignal;
}

async function rawRequest(path: string, { method = 'GET', body, auth = false, signal }: RequestOptions) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'same-origin', // manda o cookie de sessão (front e API no mesmo domínio)
      signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK_ERROR', 'Sem conexão com o servidor. Verifique sua internet e tente de novo.');
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorDTO | null;
    if (response.status === 401 && auth) onUnauthorized?.();
    throw new ApiError(
      response.status,
      payload?.error.code ?? 'UNKNOWN',
      payload?.error.message ?? 'Algo deu errado. Tente novamente.',
      payload?.error.details,
    );
  }

  return response;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await rawRequest(path, options);
  if (response.status === 204) return undefined as T; // ex.: logout, sem corpo
  return (await response.json()) as T;
}

/** Baixa um arquivo de uma rota autenticada (ex.: exportação CSV). */
export async function downloadFile(path: string, fallbackName: string) {
  const response = await rawRequest(path, { auth: true });
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
