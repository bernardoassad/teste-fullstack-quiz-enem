import type { FastifyReply, FastifyRequest } from 'fastify';
import { unauthorized } from '../../lib/errors';
import { AUTH_COOKIE } from './auth.cookie';
import { verifyToken } from './auth.service';

/**
 * Hook de autenticação. Registrado no escopo das rotas /api/admin,
 * então TODA rota de admin passa por aqui antes do handler — não dá para
 * esquecer de proteger uma rota nova.
 *
 * O token vem do cookie httpOnly que o login gravou (o navegador manda sozinho).
 */
export async function requireAdmin(request: FastifyRequest, _reply: FastifyReply) {
  const token = request.cookies[AUTH_COOKIE];
  if (!token) {
    throw unauthorized();
  }
  request.admin = verifyToken(token, request.server.env.JWT_SECRET);
}
