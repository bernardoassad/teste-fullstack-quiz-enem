import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildAnswers, setupTestApp } from './helpers';

let ctx: Awaited<ReturnType<typeof setupTestApp>>;

beforeAll(async () => {
  ctx = await setupTestApp();
});
afterAll(async () => {
  await ctx?.close();
});

const contact = { name: 'Maria Silva', email: 'maria@email.com', phone: '(11) 98765-4321' };

describe('GET /api/quiz', () => {
  it('devolve as 10 perguntas em ordem, sem expor os pesos', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/quiz' });
    expect(res.statusCode).toBe(200);

    const body = res.json();
    expect(body.title).toContain('ENEM');
    expect(body.questions).toHaveLength(10);
    expect(body.questions.map((q: { position: number }) => q.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(JSON.stringify(body)).not.toContain('weight');
  });
});

describe('POST /api/leads', () => {
  it('cria o lead (201), calcula a pontuação no servidor e devolve o resumo', async () => {
    const answers = await buildAnswers(ctx.app, (n) => n - 1); // sempre a melhor alternativa
    const res = await ctx.app.inject({ method: 'POST', url: '/api/leads', payload: { ...contact, answers } });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.score).toBe(100);
    expect(body.band.key).toBe('RETA_FINAL');
    expect(body.answers).toHaveLength(10);
    expect(body.answers[0]).toMatchObject({ question: 'Em que etapa dos estudos você está?' });
  });

  it('ignora qualquer "score" enviado pelo cliente', async () => {
    const answers = await buildAnswers(ctx.app, () => 0);
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/leads',
      payload: { ...contact, email: 'espertinho@email.com', answers, score: 100 },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().score).toBe(8);
  });

  it('deduplica por e-mail: o mesmo e-mail atualiza o lead (200) e soma uma tentativa', async () => {
    const answers = await buildAnswers(ctx.app, () => 1);
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/leads',
      payload: { ...contact, email: 'MARIA@email.com', answers },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().score).toBe(39);

    const { rows } = await ctx.db.execute<{ attempts: number; total: string }>(
      sql`SELECT attempts, (SELECT count(*) FROM leads WHERE email = 'maria@email.com') AS total FROM leads WHERE email = 'maria@email.com'`,
    );
    expect(rows[0]).toMatchObject({ attempts: 2, total: '1' });
  });

  it('valida os dados de contato no servidor (400) com erro por campo', async () => {
    const answers = await buildAnswers(ctx.app, () => 0);
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/leads',
      payload: { name: 'Jo', email: 'invalido', phone: '98765-4321', answers },
    });
    expect(res.statusCode).toBe(400);
    const { error } = res.json();
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(error.details).sort()).toEqual(['email', 'name', 'phone']);
  });

  it('recusa respostas incompletas (422) e não grava nada', async () => {
    const answers = (await buildAnswers(ctx.app, () => 0)).slice(0, 5);
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/leads',
      payload: { ...contact, email: 'incompleto@email.com', answers },
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().error.code).toBe('INVALID_ANSWERS');

    const { rows } = await ctx.db.execute(sql`SELECT 1 FROM leads WHERE email = 'incompleto@email.com'`);
    expect(rows).toHaveLength(0);
  });

  it('recusa alternativa de outra pergunta (422)', async () => {
    const answers = await buildAnswers(ctx.app, () => 0);
    answers[1] = { questionId: answers[1]!.questionId, optionId: answers[0]!.optionId };
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/leads',
      payload: { ...contact, email: 'forjado@email.com', answers },
    });
    expect(res.statusCode).toBe(422);
  });

  it('responde 400 para JSON malformado', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/leads',
      headers: { 'content-type': 'application/json' },
      payload: '{nome:',
    });
    expect(res.statusCode).toBe(400);
  });
});

describe('rotas inexistentes', () => {
  it('respondem 404 no formato padrão de erro', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/nao-existe' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });
});
