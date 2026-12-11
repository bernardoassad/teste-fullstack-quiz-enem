import type { FastifyPluginAsync } from 'fastify';
import { loginSchema, type LoginResponseDTO } from '@quiz/shared';
import { AUTH_COOKIE, authCookieOptions } from './auth.cookie';
import { requireAdmin } from './auth.plugin';
import { login } from './auth.service';

export const authRoutes: FastifyPluginAsync = async (app) => {
  /**
   * POST /api/auth/login — confere as credenciais e grava o token (JWT, 8h)
   * num cookie httpOnly. O corpo da resposta traz só o usuário, nunca o token.
   */
  app.post(
    '/auth/login',
    {
      // Contra força bruta: 5 tentativas por minuto por IP.
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (request, reply): Promise<LoginResponseDTO> => {
      const credentials = loginSchema.parse(request.body);
      const { token, expiresIn, user } = await login(
        app.db,
        credentials,
        app.env.JWT_SECRET,
        app.env.JWT_EXPIRES_IN_SECONDS,
      );
      reply.setCookie(AUTH_COOKIE, token, authCookieOptions(expiresIn));
      return { expiresIn, user };
    },
  );

  /** POST /api/auth/logout — apaga o cookie. Funciona mesmo sem sessão (idempotente). */
  app.post('/auth/logout', async (_request, reply) => {
    reply.clearCookie(AUTH_COOKIE, authCookieOptions(0));
    return reply.status(204).send();
  });

  /** GET /api/auth/me — confirma se a sessão ainda vale (usado ao abrir o admin). */
  app.get('/auth/me', { onRequest: requireAdmin }, async (request) => request.admin);
};
