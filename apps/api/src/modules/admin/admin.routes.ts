import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { formatPhone, getBandByKey, listLeadsQuerySchema } from '@quiz/shared';
import { toCsv } from '../../lib/csv';
import { notFound } from '../../lib/errors';
import { requireAdmin } from '../auth/auth.plugin';
import { findLeadById, getStats, listAllLeads, listLeads } from './admin.repository';

const idParamsSchema = z.object({ id: z.string().uuid('Id de lead inválido.') });
const exportQuerySchema = listLeadsQuerySchema.pick({ search: true, band: true });

export const adminRoutes: FastifyPluginAsync = async (app) => {
  // Protege TODAS as rotas deste plugin (prefixo /api/admin), no backend.
  app.addHook('onRequest', requireAdmin);

  /** GET /api/admin/leads?search=&band=&page=&pageSize= */
  app.get('/leads', async (request) => {
    const query = listLeadsQuerySchema.parse(request.query);
    return listLeads(app.db, query);
  });

  /** GET /api/admin/leads/export?search=&band= — CSV com os mesmos filtros da tela. */
  app.get('/leads/export', async (request, reply) => {
    const filters = exportQuerySchema.parse(request.query);
    const rows = await listAllLeads(app.db, filters);

    const csv = toCsv(
      ['Nome', 'E-mail', 'Telefone', 'Pontuação', 'Faixa', 'Tentativas', 'Cadastrado em', 'Atualizado em'],
      rows.map((l) => [
        l.name,
        l.email,
        formatPhone(l.phone),
        l.score,
        getBandByKey(l.band).label,
        l.attempts,
        new Date(l.createdAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
        new Date(l.updatedAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
      ]),
    );

    const date = new Date().toISOString().slice(0, 10);
    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="leads-${date}.csv"`)
      .send(csv);
  });

  /** GET /api/admin/leads/:id — detalhe com todas as respostas. */
  app.get('/leads/:id', async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    const lead = await findLeadById(app.db, id);
    if (!lead) throw notFound('Lead não encontrado.');
    return lead;
  });

  /** GET /api/admin/stats — números do dashboard. */
  app.get('/stats', async () => getStats(app.db));
};
