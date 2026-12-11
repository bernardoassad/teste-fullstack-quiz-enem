import 'fastify';
import type { AdminUserDTO } from '@quiz/shared';
import type { Database } from './db/client';
import type { Env } from './env';

declare module 'fastify' {
  interface FastifyInstance {
    db: Database;
    env: Env;
  }
  interface FastifyRequest {
    /** Preenchido pelo hook requireAdmin nas rotas protegidas. */
    admin?: AdminUserDTO;
  }
}
