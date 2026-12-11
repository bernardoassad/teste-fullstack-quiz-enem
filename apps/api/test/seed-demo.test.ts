import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedDemoLeads } from '../src/db/seed-demo';
import { buildAnswers, setupTestApp } from './helpers';

let ctx: Awaited<ReturnType<typeof setupTestApp>>;

beforeAll(async () => {
  ctx = await setupTestApp();
});
afterAll(async () => {
  await ctx?.close();
});

const countDemo = async () => {
  const { rows } = await ctx.db.execute<{ n: string }>(
    sql`SELECT count(*) AS n FROM leads WHERE email LIKE '%@exemplo.com.br'`,
  );
  return Number(rows[0]!.n);
};

describe('seed de demonstração', () => {
  it('cria os leads fictícios, pode rodar de novo sem duplicar e não toca em lead real', async () => {
    const answers = await buildAnswers(ctx.app, () => 0);
    await ctx.app.inject({
      method: 'POST',
      url: '/api/leads',
      payload: { name: 'Lead Real', email: 'real@email.com', phone: '11987654321', answers },
    });

    await seedDemoLeads(ctx.db, 20);
    await seedDemoLeads(ctx.db, 20);

    expect(await countDemo()).toBe(20);
    const { rows } = await ctx.db.execute<{ n: string }>(sql`SELECT count(*) AS n FROM leads WHERE email = 'real@email.com'`);
    expect(Number(rows[0]!.n)).toBe(1);
  });

  it('gera leads que passam pela mesma regra de pontuação, com as 10 respostas', async () => {
    const { rows } = await ctx.db.execute<{ score: number; total: number; answers: string }>(sql`
      SELECT l.score, sum(a.weight)::int AS total, count(a.id) AS answers
      FROM leads l JOIN lead_answers a ON a.lead_id = l.id
      WHERE l.email LIKE '%@exemplo.com.br'
      GROUP BY l.id, l.score
    `);
    expect(rows.length).toBe(20);
    for (const r of rows) {
      expect(Number(r.answers)).toBe(10);
      expect(r.score).toBe(r.total); // soma máxima atual = 100, então nota = soma dos pesos
    }
  });
});
