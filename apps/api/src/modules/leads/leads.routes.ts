import type { FastifyPluginAsync } from 'fastify';
import { submitLeadSchema } from '@quiz/shared';
import { submitLead } from './leads.service';

export const leadsRoutes: FastifyPluginAsync = async (app) => {
  /**
   * POST /api/leads — recebe contato + respostas, devolve o resultado.
   * 201 quando é um lead novo; 200 quando o e-mail já existia (atualizado).
   */
  app.post(
    '/leads',
    {
      config: {
        // Proteção contra abuso: no máximo 10 envios por IP a cada 10 minutos.
        rateLimit: { max: 10, timeWindow: '10 minutes' },
      },
    },
    async (request, reply) => {
      const data = submitLeadSchema.parse(request.body); // ZodError → 400
      const { created, result } = await submitLead(app.db, data); // regra violada → 422
      return reply.status(created ? 201 : 200).send(result);
    },
  );
};
