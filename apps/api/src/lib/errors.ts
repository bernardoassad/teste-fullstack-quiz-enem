import type { FastifyError, FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import type { ApiErrorDTO } from '@quiz/shared';
import { InvalidAnswersError } from '../domain/scoring';

/** Erro de aplicação com status HTTP explícito. */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export const unauthorized = (message = 'Faça login para continuar.') =>
  new AppError(401, 'UNAUTHORIZED', message);

export const notFound = (message = 'Recurso não encontrado.') => new AppError(404, 'NOT_FOUND', message);

function body(code: string, message: string, details?: Record<string, string[]>): ApiErrorDTO {
  return { error: { code, message, ...(details ? { details } : {}) } };
}

/**
 * Um único lugar decide como cada tipo de erro vira resposta HTTP.
 * As rotas só lançam; nunca montam resposta de erro na mão.
 *
 * 400 → requisição malformada / dados inválidos (Zod)
 * 401 → sem login ou token inválido
 * 404 → não encontrado
 * 422 → dados bem formados, mas que violam regra de negócio (respostas do quiz)
 * 429 → excesso de requisições (rate limit)
 * 500 → erro inesperado (detalhe só no log, nunca para o cliente)
 */
export function registerErrorHandler(app: FastifyInstance, options: { spaFallback?: boolean } = {}) {
  app.setErrorHandler((error: FastifyError | Error, request, reply) => {
    if (error instanceof ZodError) {
      const flat = error.flatten();
      const details: Record<string, string[]> = { ...(flat.fieldErrors as Record<string, string[]>) };
      if (flat.formErrors.length) details._ = flat.formErrors;
      return reply.status(400).send(body('VALIDATION_ERROR', 'Dados inválidos.', details));
    }

    if (error instanceof InvalidAnswersError) {
      return reply.status(422).send(body('INVALID_ANSWERS', error.message, error.details));
    }

    if (error instanceof AppError) {
      return reply.status(error.statusCode).send(body(error.code, error.message, error.details));
    }

    const statusCode = (error as FastifyError).statusCode;

    if (statusCode === 429) {
      return reply
        .status(429)
        .send(body('TOO_MANY_REQUESTS', 'Muitas tentativas. Aguarde um pouco e tente novamente.'));
    }

    // Erros do próprio Fastify (JSON malformado, body grande demais, etc.)
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply.status(statusCode).send(body('BAD_REQUEST', 'Requisição inválida.'));
    }

    request.log.error({ err: error }, 'Erro inesperado');
    return reply.status(500).send(body('INTERNAL_ERROR', 'Erro interno. Tente novamente em instantes.'));
  });

  app.setNotFoundHandler((request, reply) => {
    // Em produção a API também serve o front (SPA): qualquer GET fora de /api
    // devolve o index.html e o React Router decide a tela (/admin, /resultado...).
    const isFile = /\.[a-z0-9]+(\?.*)?$/i.test(request.url); // /assets/x.js que não existe deve dar 404
    if (options.spaFallback && request.method === 'GET' && !request.url.startsWith('/api') && !isFile) {
      return reply.header('Cache-Control', 'no-cache').sendFile('index.html');
    }
    reply.status(404).send(body('NOT_FOUND', `Rota ${request.method} ${request.url} não existe.`));
  });
}
