import { sql } from 'drizzle-orm';
import { buildApp } from '../src/app';
import { createDatabase } from '../src/db/client';
import { runMigrations } from '../src/db/migrate';
import { seedDatabase } from '../src/db/seed';
import type { Env } from '../src/env';

export const TEST_ADMIN = { name: 'Admin Teste', email: 'admin@teste.com', password: 'Senha@Teste1' };

const TEST_DB_URL =
  process.env.DATABASE_URL_TEST ?? 'postgresql://postgres:postgres@localhost:5433/quiz_enem_test';

/**
 * Sobe a aplicação contra o banco de TESTE: zera o schema, aplica as
 * migrations e roda o seed. Cada arquivo de teste começa de um banco limpo.
 */
export async function setupTestApp(overrides: Partial<Env> = {}) {
  const { db, pool } = createDatabase(TEST_DB_URL);
  await db.execute(sql`DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;`);
  await runMigrations(TEST_DB_URL);
  await seedDatabase(db, TEST_ADMIN);

  const env: Env = {
    NODE_ENV: 'test',
    PORT: 0,
    DATABASE_URL: TEST_DB_URL,
    JWT_SECRET: 'segredo-de-teste-com-tamanho-suficiente',
    JWT_EXPIRES_IN_SECONDS: 3600,
    CORS_ORIGIN: 'http://localhost:5173',
    RATE_LIMIT_ENABLED: false,
    ...overrides,
  };

  const app = await buildApp({ db, env });
  await app.ready();

  return {
    app,
    db,
    async close() {
      await app.close();
      await pool.end();
    },
  };
}

type TestApp = Awaited<ReturnType<typeof setupTestApp>>['app'];

/** Busca o quiz pela API e monta respostas escolhendo a alternativa de índice `pick`. */
export async function buildAnswers(app: TestApp, pick: (optionCount: number) => number) {
  const res = await app.inject({ method: 'GET', url: '/api/quiz' });
  const quiz = res.json() as { questions: { id: number; options: { id: number }[] }[] };
  return quiz.questions.map((q) => ({ questionId: q.id, optionId: q.options[pick(q.options.length)]!.id }));
}

/** Faz login e devolve o token que veio no cookie quiz_admin (como o navegador guardaria). */
export async function loginToken(app: TestApp) {
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { email: TEST_ADMIN.email, password: TEST_ADMIN.password },
  });
  const cookie = res.cookies.find((c) => c.name === 'quiz_admin');
  if (!cookie) throw new Error('Login não gravou o cookie de sessão.');
  return cookie.value;
}
