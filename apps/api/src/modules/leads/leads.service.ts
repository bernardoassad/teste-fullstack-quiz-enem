import { sql } from 'drizzle-orm';
import type { ResultDTO, SubmitLeadData } from '@quiz/shared';
import type { Database } from '../../db/client';
import { leadAnswers, leads } from '../../db/schema';
import { calculateScore } from '../../domain/scoring';
import { findActiveQuestions } from '../quiz/quiz.repository';

export interface SubmitLeadResult {
  created: boolean;
  result: ResultDTO;
}

/**
 * Recebe um lead JÁ validado pelo schema (nome/e-mail/telefone ok),
 * calcula a pontuação no servidor e persiste tudo numa transação:
 * ou grava lead + respostas, ou não grava nada.
 */
export async function submitLead(db: Database, data: SubmitLeadData): Promise<SubmitLeadResult> {
  return db.transaction(async (tx) => {
    // As perguntas são lidas do banco a cada envio: a pontuação usa sempre
    // os pesos atuais, nunca nada que venha do navegador.
    const questions = await findActiveQuestions(tx);
    const scoring = calculateScore(questions, data.answers);

    // Upsert pelo e-mail (deduplicação). `xmax = 0` é um truque do Postgres:
    // é verdadeiro quando a linha acabou de ser INSERIDA e falso quando foi
    // ATUALIZADA — assim sabemos se respondemos 201 ou 200 sem outra consulta.
    const [lead] = await tx
      .insert(leads)
      .values({
        name: data.name,
        email: data.email,
        phone: data.phone,
        score: scoring.score,
        band: scoring.band.key,
      })
      .onConflictDoUpdate({
        target: leads.email,
        set: {
          name: data.name,
          phone: data.phone,
          score: scoring.score,
          band: scoring.band.key,
          attempts: sql`${leads.attempts} + 1`,
          updatedAt: sql`now()`,
        },
      })
      .returning({ id: leads.id, name: leads.name, inserted: sql<boolean>`(xmax = 0)` });

    const leadId = lead!.id;

    // Refez o quiz: as respostas antigas dão lugar às novas.
    await tx.delete(leadAnswers).where(sql`${leadAnswers.leadId} = ${leadId}`);
    await tx.insert(leadAnswers).values(
      scoring.answers.map((a) => ({
        leadId,
        questionId: a.questionId,
        optionId: a.optionId,
        position: a.position,
        questionText: a.questionText,
        optionText: a.optionText,
        weight: a.weight,
      })),
    );

    return {
      created: lead!.inserted,
      result: {
        leadId,
        name: lead!.name,
        score: scoring.score,
        band: { key: scoring.band.key, label: scoring.band.label, message: scoring.band.message },
        answers: scoring.answers.map((a) => ({
          questionId: a.questionId,
          question: a.questionText,
          option: a.optionText,
        })),
      },
    };
  });
}
