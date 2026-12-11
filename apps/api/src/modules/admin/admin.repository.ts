import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import type { BandKey, LeadDetailDTO, LeadListItemDTO, PaginatedDTO, StatsDTO } from '@quiz/shared';
import type { Database } from '../../db/client';
import { leadAnswers, leads } from '../../db/schema';

export interface LeadFilters {
  search?: string;
  band?: BandKey;
}

/** Escapa % e _ para a busca do usuário não virar curinga do LIKE. */
function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

function buildWhere({ search, band }: LeadFilters): SQL | undefined {
  const conditions: SQL[] = [];
  if (search) {
    const term = `%${escapeLike(search)}%`;
    conditions.push(or(ilike(leads.name, term), ilike(leads.email, term))!);
  }
  if (band) conditions.push(eq(leads.band, band));
  return conditions.length ? and(...conditions) : undefined;
}

function toListItem(row: typeof leads.$inferSelect): LeadListItemDTO {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    score: row.score,
    band: row.band,
    attempts: row.attempts,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listLeads(
  db: Database,
  filters: LeadFilters & { page: number; pageSize: number },
): Promise<PaginatedDTO<LeadListItemDTO>> {
  const where = buildWhere(filters);

  // Página e total em paralelo.
  const [rows, [totalRow]] = await Promise.all([
    db
      .select()
      .from(leads)
      .where(where)
      .orderBy(desc(leads.createdAt), desc(leads.id))
      .limit(filters.pageSize)
      .offset((filters.page - 1) * filters.pageSize),
    db.select({ total: count() }).from(leads).where(where),
  ]);

  const total = totalRow?.total ?? 0;
  return {
    data: rows.map(toListItem),
    pagination: {
      page: filters.page,
      pageSize: filters.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
    },
  };
}

export async function findLeadById(db: Database, id: string): Promise<LeadDetailDTO | null> {
  const row = await db.query.leads.findFirst({
    where: eq(leads.id, id),
    with: { answers: { orderBy: asc(leadAnswers.position) } },
  });
  if (!row) return null;

  return {
    ...toListItem(row),
    answers: row.answers.map((a) => ({
      questionId: a.questionId,
      position: a.position,
      question: a.questionText,
      option: a.optionText,
      weight: a.weight,
    })),
  };
}

/** Todos os leads do filtro (sem paginação), para exportar em CSV. */
export async function listAllLeads(db: Database, filters: LeadFilters): Promise<LeadListItemDTO[]> {
  const rows = await db.select().from(leads).where(buildWhere(filters)).orderBy(desc(leads.createdAt));
  return rows.map(toListItem);
}

export async function getStats(db: Database, days = 14): Promise<StatsDTO> {
  const [totals, byBand, byDay] = await Promise.all([
    db
      .select({ total: count(), average: sql<string | null>`round(avg(${leads.score}))` })
      .from(leads),
    db.select({ band: leads.band, count: count() }).from(leads).groupBy(leads.band),
    // generate_series cria um dia por linha, então dias sem lead aparecem com 0
    // (o gráfico não "pula" dias). Datas no fuso de São Paulo.
    db.execute<{ date: string; count: string }>(sql`
      SELECT to_char(d.day, 'YYYY-MM-DD') AS date, COUNT(l.id) AS count
      FROM generate_series(
        (now() AT TIME ZONE 'America/Sao_Paulo')::date - ${days - 1}::int,
        (now() AT TIME ZONE 'America/Sao_Paulo')::date,
        interval '1 day'
      ) AS d(day)
      LEFT JOIN leads l ON (l.created_at AT TIME ZONE 'America/Sao_Paulo')::date = d.day
      GROUP BY d.day
      ORDER BY d.day
    `),
  ]);

  const countsByBand = new Map(byBand.map((b) => [b.band, b.count]));
  return {
    total: totals[0]?.total ?? 0,
    averageScore: Number(totals[0]?.average ?? 0),
    byBand: (['PONTO_DE_PARTIDA', 'EM_CONSTRUCAO', 'BOM_CAMINHO', 'RETA_FINAL'] as const).map((band) => ({
      band,
      count: countsByBand.get(band) ?? 0,
    })),
    byDay: byDay.rows.map((r) => ({ date: r.date, count: Number(r.count) })),
  };
}
