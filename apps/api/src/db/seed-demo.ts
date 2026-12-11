import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { like } from 'drizzle-orm';
import { calculateScore, type ScoringQuestion } from '../domain/scoring';
import { findActiveQuestions } from '../modules/quiz/quiz.repository';
import { createDatabase, type Database } from './client';
import { leadAnswers, leads } from './schema';

/**
 * Leads FICTÍCIOS para demonstrar o admin (dashboard, filtros, detalhe).
 * - Todos usam o domínio @exemplo.com.br: é assim que o script os reconhece.
 * - Idempotente: apaga só os leads @exemplo.com.br e recria. Leads reais nunca são tocados.
 * - A pontuação passa pela mesma regra do servidor (calculateScore).
 * - Números "aleatórios" vêm de um gerador com semente fixa: o resultado é sempre o mesmo.
 */

export const DEMO_EMAIL_DOMAIN = '@exemplo.com.br';

const FIRST_NAMES = [
  'Ana', 'Bruno', 'Camila', 'Diego', 'Eduarda', 'Felipe', 'Gabriela', 'Henrique', 'Isabela', 'João Pedro',
  'Larissa', 'Mateus', 'Natália', 'Otávio', 'Paula', 'Rafael', 'Sofia', 'Thiago', 'Valentina', 'Lucas',
  'Beatriz', 'Gustavo', 'Júlia', 'Pedro', 'Manuela', 'Enzo', 'Lara', 'Davi', 'Helena', 'Samuel',
];
const LAST_NAMES = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Alves', 'Pereira', 'Lima', 'Gomes',
  'Costa', 'Ribeiro', 'Martins', 'Carvalho', 'Rocha', 'Almeida', 'Nunes', 'Mendes', 'Barbosa', 'Freitas',
];
const DDDS = [11, 11, 11, 21, 31, 41, 51, 61, 71, 81, 85, 19, 27, 48];

/** Gerador pseudoaleatório com semente (mulberry32): mesmo resultado a cada execução. */
function seededRandom(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function slug(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, '.');
}

/**
 * Cada lead tem um "nível de preparação" de 0 a 1. Ele puxa as escolhas para
 * alternativas melhores ou piores, o que espalha os leads pelas 4 faixas.
 */
function pickAnswers(questions: ScoringQuestion[], level: number, rand: () => number) {
  return questions.map((q) => {
    const sorted = [...q.options].sort((a, b) => a.weight - b.weight);
    const target = level * (sorted.length - 1) + (rand() - 0.5) * 1.6;
    const index = Math.max(0, Math.min(sorted.length - 1, Math.round(target)));
    return { questionId: q.id, optionId: sorted[index]!.id };
  });
}

export async function seedDemoLeads(db: Database, count = 42) {
  const questions = await findActiveQuestions(db);
  const rand = seededRandom(2026);
  const usedEmails = new Set<string>();
  const now = Date.now();

  await db.transaction(async (tx) => {
    // Remove só os leads de demonstração (as respostas saem junto, por cascade).
    await tx.delete(leads).where(like(leads.email, `%${DEMO_EMAIL_DOMAIN}`));

    for (let i = 0; i < count; i++) {
      const first = FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)]!;
      const last = LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)]!;
      let email = `${slug(first)}.${slug(last)}${DEMO_EMAIL_DOMAIN}`;
      if (usedEmails.has(email)) email = `${slug(first)}.${slug(last)}${i}${DEMO_EMAIL_DOMAIN}`;
      usedEmails.add(email);

      const ddd = DDDS[Math.floor(rand() * DDDS.length)]!;
      const phone = `${ddd}9${String(Math.floor(rand() * 1e8)).padStart(8, '0')}`;

      // Mais leads nos dias recentes, cada um num horário entre 8h e 23h.
      const daysAgo = Math.floor(Math.pow(rand(), 1.4) * 14);
      const createdAt = new Date(now - daysAgo * 86_400_000);
      createdAt.setUTCHours(11 + Math.floor(rand() * 15), Math.floor(rand() * 60), 0, 0);
      if (createdAt.getTime() > now) createdAt.setTime(now - Math.floor(rand() * 3_600_000));

      const scoring = calculateScore(questions, pickAnswers(questions, rand(), rand));
      const attempts = rand() < 0.15 ? 2 : 1;
      const updatedAt = attempts > 1 ? new Date(Math.min(now, createdAt.getTime() + 86_400_000)) : createdAt;

      const [lead] = await tx
        .insert(leads)
        .values({
          name: `${first} ${last}`,
          email,
          phone,
          score: scoring.score,
          band: scoring.band.key,
          attempts,
          createdAt,
          updatedAt,
        })
        .returning({ id: leads.id });

      await tx.insert(leadAnswers).values(
        scoring.answers.map((a) => ({
          leadId: lead!.id,
          questionId: a.questionId,
          optionId: a.optionId,
          position: a.position,
          questionText: a.questionText,
          optionText: a.optionText,
          weight: a.weight,
        })),
      );
    }
  });

  return count;
}

// Linha de comando: roda com --force (local) ou com SEED_DEMO=true (deploy).
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const enabled = process.argv.includes('--force') || process.env.SEED_DEMO === 'true';
  if (!enabled) {
    console.log('Seed de demonstração desligado (defina SEED_DEMO=true para ligar).');
  } else {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL não definida.');
    const { db, pool } = createDatabase(url);
    seedDemoLeads(db)
      .then((n) => console.log(`✔ ${n} leads de demonstração (${DEMO_EMAIL_DOMAIN}) recriados.`))
      .catch((err) => {
        console.error(err);
        process.exitCode = 1;
      })
      .finally(() => pool.end());
  }
}
