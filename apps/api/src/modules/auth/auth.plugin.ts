import type { FastifyReply, FastifyRequest } from 'fastify';
import { unauthorized } from '../../lib/errors';
import { verifyToken } from './auth.service';

/**
 * Hook de autenticação. Registrado no escopo das rotas /api/admin,
 * então TODA rota de admin passa por aqui antes do handler — não dá para
 * esquecer de proteger uma rota nova.
 */
export async function requireAdmin(request: FastifyRequest, _reply: FastifyReply) {
  const header = request.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw unauthorized();
  }
  request.admin = verifyToken(header.slice('Bearer '.length).trim(), request.server.env.JWT_SECRET);
}
