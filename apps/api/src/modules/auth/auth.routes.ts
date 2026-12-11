import type { FastifyPluginAsync } from 'fastify';
import { loginSchema } from '@quiz/shared';
import { requireAdmin } from './auth.plugin';
import { login } from './auth.service';

export const authRoutes: FastifyPluginAsync = async (app) => {
  /** POST /api/auth/login — devolve um token JWT válido por 8h. */
  app.post(
    '/auth/login',
    {
      // Contra força bruta: 5 tentativas por minuto por IP.
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (request) => {
      const credentials = loginSchema.parse(request.body);
      return login(app.db, credentials, app.env.JWT_SECRET, app.env.JWT_EXPIRES_IN_SECONDS);
    },
  );

  /** GET /api/auth/me — confirma se o token ainda vale (usado ao abrir o admin). */
  app.get('/auth/me', { onRequest: requireAdmin }, async (request) => request.admin);
};
