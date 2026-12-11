import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildAnswers, loginToken, setupTestApp, TEST_ADMIN } from './helpers';

let ctx: Awaited<ReturnType<typeof setupTestApp>>;
let token: string;

beforeAll(async () => {
  ctx = await setupTestApp();

  // Três leads em faixas diferentes
  const leads = [
    { name: 'Ana Souza', email: 'ana@email.com', pick: (n: number) => n - 1 }, // 100 → Reta final
    { name: 'Bruno Lima', email: 'bruno@email.com', pick: () => 1 }, // 39 → Em construção
    { name: 'Carla Dias', email: 'carla@escola.com', pick: () => 0 }, // 8 → Ponto de partida
  ];
  for (const lead of leads) {
    const answers = await buildAnswers(ctx.app, lead.pick);
    await ctx.app.inject({
      method: 'POST',
      url: '/api/leads',
      payload: { name: lead.name, email: lead.email, phone: '11987654321', answers },
    });
  }

  token = await loginToken(ctx.app);
});
afterAll(async () => {
  await ctx?.close();
});

// O navegador manda o cookie sozinho; nos testes, mandamos o mesmo cabeçalho na mão.
const auth = () => ({ cookie: `quiz_admin=${token}` });

describe('autenticação', () => {
  it('login grava o token num cookie httpOnly e NÃO devolve o token no JSON', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: TEST_ADMIN.email.toUpperCase(), password: TEST_ADMIN.password },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().user.email).toBe(TEST_ADMIN.email);
    expect(res.json()).not.toHaveProperty('token');

    const cookie = res.cookies.find((c) => c.name === 'quiz_admin');
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Strict', path: '/api', maxAge: 3600 });
    expect(cookie?.value).toEqual(expect.any(String));
  });

  it('com o cookie, /api/auth/me devolve quem está logado', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/auth/me', headers: auth() });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ email: TEST_ADMIN.email, name: TEST_ADMIN.name });
  });

  it('logout apaga o cookie (204), mesmo sem sessão', async () => {
    const res = await ctx.app.inject({ method: 'POST', url: '/api/auth/logout' });
    expect(res.statusCode).toBe(204);
    const cookie = res.cookies.find((c) => c.name === 'quiz_admin');
    expect(cookie?.value).toBe('');
    expect(cookie?.maxAge).toBe(0);
  });

  it('não aceita mais o token no header Authorization (só pelo cookie)', async () => {
    const res = await ctx.app.inject({
      method: 'GET',
      url: '/api/admin/leads',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('senha errada e e-mail inexistente dão a MESMA resposta 401', async () => {
    const wrongPass = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: TEST_ADMIN.email, password: 'errada' },
    });
    const noUser = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'ninguem@teste.com', password: 'errada' },
    });
    expect(wrongPass.statusCode).toBe(401);
    expect(noUser.statusCode).toBe(401);
    expect(wrongPass.json()).toEqual(noUser.json());
  });

  it.each(['/api/admin/leads', '/api/admin/stats', '/api/admin/leads/export', '/api/auth/me'])(
    '%s exige sessão (401 sem o cookie)',
    async (url) => {
      const res = await ctx.app.inject({ method: 'GET', url });
      expect(res.statusCode).toBe(401);
    },
  );

  it('recusa cookie com token adulterado', async () => {
    const res = await ctx.app.inject({
      method: 'GET',
      url: '/api/admin/leads',
      headers: { cookie: `quiz_admin=${token}x` },
    });
    expect(res.statusCode).toBe(401);
  });
});

describe('GET /api/admin/leads', () => {
  it('lista paginado, do mais novo para o mais antigo', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/admin/leads', headers: auth() });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.pagination).toMatchObject({ total: 3, page: 1, totalPages: 1 });
    expect(body.data.map((l: { name: string }) => l.name)).toEqual(['Carla Dias', 'Bruno Lima', 'Ana Souza']);
    expect(body.data[0]).toMatchObject({ email: 'carla@escola.com', phone: '11987654321', score: 8 });
  });

  it('busca por nome (sem diferenciar maiúsculas)', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/admin/leads?search=BRUNO', headers: auth() });
    expect(res.json().data).toHaveLength(1);
  });

  it('busca por e-mail', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/admin/leads?search=escola', headers: auth() });
    expect(res.json().data.map((l: { name: string }) => l.name)).toEqual(['Carla Dias']);
  });

  it('trata % da busca como texto, não como curinga', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/admin/leads?search=%25', headers: auth() });
    expect(res.json().data).toHaveLength(0);
  });

  it('filtra por faixa', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/admin/leads?band=RETA_FINAL', headers: auth() });
    expect(res.json().data.map((l: { name: string }) => l.name)).toEqual(['Ana Souza']);
  });

  it('valida a query (400 para faixa inexistente)', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/admin/leads?band=XPTO', headers: auth() });
    expect(res.statusCode).toBe(400);
  });

  it('pagina corretamente', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/admin/leads?page=2&pageSize=2', headers: auth() });
    expect(res.json().data).toHaveLength(1);
    expect(res.json().pagination).toMatchObject({ totalPages: 2, page: 2 });
  });
});

describe('GET /api/admin/leads/:id', () => {
  it('mostra todas as respostas do lead, em ordem, com o peso', async () => {
    const list = await ctx.app.inject({ method: 'GET', url: '/api/admin/leads?search=ana', headers: auth() });
    const id = list.json().data[0].id;

    const res = await ctx.app.inject({ method: 'GET', url: `/api/admin/leads/${id}`, headers: auth() });
    expect(res.statusCode).toBe(200);
    const lead = res.json();
    expect(lead.answers).toHaveLength(10);
    expect(lead.answers.map((a: { position: number }) => a.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(lead.answers.every((a: { weight: number }) => a.weight === 10)).toBe(true);
  });

  it('404 para lead que não existe e 400 para id malformado', async () => {
    const missing = await ctx.app.inject({
      method: 'GET',
      url: '/api/admin/leads/00000000-0000-4000-8000-000000000000',
      headers: auth(),
    });
    const malformed = await ctx.app.inject({ method: 'GET', url: '/api/admin/leads/abc', headers: auth() });
    expect(missing.statusCode).toBe(404);
    expect(malformed.statusCode).toBe(400);
  });
});

describe('extras do admin', () => {
  it('exporta CSV respeitando o filtro', async () => {
    const res = await ctx.app.inject({
      method: 'GET',
      url: '/api/admin/leads/export?band=EM_CONSTRUCAO',
      headers: auth(),
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    const lines = res.body.replace('﻿', '').split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('Bruno Lima;bruno@email.com;(11) 98765-4321;39;Em construção');
  });

  it('stats traz total, média, distribuição por faixa e 14 dias', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/admin/stats', headers: auth() });
    const stats = res.json();
    expect(stats.total).toBe(3);
    expect(stats.averageScore).toBe(Math.round((100 + 39 + 8) / 3));
    expect(stats.byBand).toEqual([
      { band: 'PONTO_DE_PARTIDA', count: 1 },
      { band: 'EM_CONSTRUCAO', count: 1 },
      { band: 'BOM_CAMINHO', count: 0 },
      { band: 'RETA_FINAL', count: 1 },
    ]);
    expect(stats.byDay).toHaveLength(14);
    expect(stats.byDay.at(-1).count).toBe(3);
  });
});
