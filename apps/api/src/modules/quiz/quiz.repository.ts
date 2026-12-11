import { asc, eq } from 'drizzle-orm';
import type { Database } from '../../db/client';
import { options, questions } from '../../db/schema';
import type { ScoringQuestion } from '../../domain/scoring';

/** Perguntas ativas com alternativas e PESOS (uso interno do servidor). */
export async function findActiveQuestions(db: Pick<Database, 'query'>): Promise<ScoringQuestion[]> {
  const rows = await db.query.questions.findMany({
    where: eq(questions.active, true),
    orderBy: asc(questions.position),
    with: { options: { orderBy: asc(options.position) } },
  });

  return rows.map((q) => ({
    id: q.id,
    position: q.position,
    text: q.text,
    options: q.options.map((o) => ({ id: o.id, text: o.text, weight: o.weight })),
  }));
}
