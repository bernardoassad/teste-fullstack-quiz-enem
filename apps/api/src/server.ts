import path from 'node:path';
import { buildApp } from './app';
import { createDatabase } from './db/client';
import { loadEnv } from './env';

const env = loadEnv();
const { db, pool } = createDatabase(env.DATABASE_URL);

const app = await buildApp({
  db,
  env,
  webDistDir: env.WEB_DIST_DIR ? path.resolve(env.WEB_DIST_DIR) : undefined,
  logger: env.NODE_ENV === 'production' ? true : { level: 'info' },
});

// Desligamento gracioso: termina as requisições em andamento e fecha o pool.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    app.log.info(`${signal} recebido, encerrando...`);
    await app.close();
    await pool.end();
    process.exit(0);
  });
}

try {
  await app.listen({ port: env.PORT, host: '0.0.0.0' });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
