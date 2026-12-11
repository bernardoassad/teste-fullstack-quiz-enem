import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDatabase } from './client';

const here = path.dirname(fileURLToPath(import.meta.url));
// Funciona tanto rodando o .ts (src/db) quanto o build (dist/).
export const MIGRATIONS_FOLDER = path.resolve(here, here.endsWith('dist') ? '../drizzle' : '../../drizzle');

export async function runMigrations(connectionString: string) {
  const { db, pool } = createDatabase(connectionString);
  try {
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  } finally {
    await pool.end();
  }
}

// Executado direto pela linha de comando (npm run db:migrate)
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL não definida.');
  runMigrations(url)
    .then(() => console.log('✔ Migrations aplicadas.'))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
