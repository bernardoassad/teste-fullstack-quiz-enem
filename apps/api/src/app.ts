import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyServerOptions } from 'fastify';
import type { Database } from './db/client';
import type { Env } from './env';
import { registerErrorHandler } from './lib/errors';
import { adminRoutes } from './modules/admin/admin.routes';
import { authRoutes } from './modules/auth/auth.routes';
import { leadsRoutes } from './modules/leads/leads.routes';
import { quizRoutes } from './modules/quiz/quiz.routes';

/**
 * Monta a aplicação sem subir servidor. Recebe banco e configuração por
 * parâmetro (injeção de dependência): os testes passam um banco de teste
 * e usam app.inject() sem abrir porta nenhuma.
 */
export async function buildApp(deps: {
  db: Database;
  env: Env;
  logger?: FastifyServerOptions['logger'];
  /** Pasta do front já compilado (apps/web/dist). Se vier, a API também serve o site. */
  webDistDir?: string;
}) {
  const app = Fastify({
    logger: deps.logger ?? false,
    trustProxy: true, // atrás de proxy (Railway/Render), pega o IP real para o rate limit
    bodyLimit: 32 * 1024,
  });

  app.decorate('db', deps.db);
  app.decorate('env', deps.env);

  registerErrorHandler(app, { spaFallback: !!deps.webDistDir });

  if (deps.webDistDir) {
    // Front e API na mesma origem: um único serviço no deploy e nada de CORS.
    await app.register(fastifyStatic, {
      root: deps.webDistDir,
      wildcard: false,
      cacheControl: false, // quem decide o cache é o setHeaders abaixo
      // Arquivos de /assets têm hash no nome: podem ficar em cache por 1 ano.
      setHeaders: (res, filePath) => {
        if (filePath.includes('assets')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        else res.setHeader('Cache-Control', 'no-cache');
      },
    });
  }

  // Lê o cookie de sessão do admin (request.cookies) e permite gravá-lo (reply.setCookie).
  await app.register(cookie);

  await app.register(cors, {
    origin: deps.env.CORS_ORIGIN.split(',').map((o) => o.trim()),
    methods: ['GET', 'POST'],
    exposedHeaders: ['Content-Disposition'],
  });

  // global: false → só as rotas que pedirem (envio de lead e login) têm limite.
  if (deps.env.RATE_LIMIT_ENABLED) {
    await app.register(rateLimit, { global: false });
  }

  app.get('/api/health', async () => ({ status: 'ok' }));

  await app.register(
    async (api) => {
      await api.register(quizRoutes);
      await api.register(leadsRoutes);
      await api.register(authRoutes);
      await api.register(adminRoutes, { prefix: '/admin' });
    },
    { prefix: '/api' },
  );

  return app;
}
