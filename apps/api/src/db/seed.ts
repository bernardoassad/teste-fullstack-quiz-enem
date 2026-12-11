import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { sql } from 'drizzle-orm';
import { createDatabase, type Database } from './client';
import { adminUsers, options, questions } from './schema';
import { QUIZ_CONTENT } from './seed-data';

export interface SeedAdmin {
  name: string;
  email: string;
  password: string;
}

/**
 * Seed idempotente: pode rodar quantas vezes quiser.
 * - Perguntas/alternativas: "upsert" pela posição (atualiza texto e peso, não duplica).
 *   Não apagamos nada, porque respostas de leads apontam para essas linhas.
 * - Admin: cria se não existir; se já existir, mantém a senha atual.
 */
export async function seedDatabase(db: Database, admin: SeedAdmin) {
  await db.transaction(async (tx) => {
    for (const [qIndex, q] of QUIZ_CONTENT.entries()) {
      const [question] = await tx
        .insert(questions)
        .values({ position: qIndex + 1, text: q.text, active: true })
        .onConflictDoUpdate({
          target: questions.position,
          set: { text: q.text, active: true },
        })
        .returning({ id: questions.id });

      for (const [oIndex, [text, weight]] of q.options.entries()) {
        await tx
          .insert(options)
          .values({ questionId: question!.id, position: oIndex + 1, text, weight })
          .onConflictDoUpdate({
            target: [options.questionId, options.position],
            set: { text, weight },
          });
      }
    }

    // Perguntas que existiam no banco e saíram do conteúdo ficam inativas.
    await tx
      .update(questions)
      .set({ active: false })
      .where(sql`${questions.position} > ${QUIZ_CONTENT.length}`);

    const passwordHash = await bcrypt.hash(admin.password, 10);
    await tx
      .insert(adminUsers)
      .values({ name: admin.name, email: admin.email.toLowerCase(), passwordHash })
      .onConflictDoNothing({ target: adminUsers.email });
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL não definida.');

  const admin: SeedAdmin = {
    name: process.env.ADMIN_NAME ?? 'Time Comercial',
    email: process.env.ADMIN_EMAIL ?? 'admin@quiz.com',
    password: process.env.ADMIN_PASSWORD ?? 'Admin@123',
  };

  const { db, pool } = createDatabase(url);
  seedDatabase(db, admin)
    .then(() => {
      console.log(`✔ Seed concluído: ${QUIZ_CONTENT.length} perguntas e admin ${admin.email}.`);
    })
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
