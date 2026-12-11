import type { FastifyPluginAsync } from 'fastify';
import type { QuizDTO } from '@quiz/shared';
import { findActiveQuestions } from './quiz.repository';

export const QUIZ_TITLE = 'Qual é a sua chance real de passar no ENEM?';

export const quizRoutes: FastifyPluginAsync = async (app) => {
  /** GET /api/quiz — conteúdo público do quiz, SEM os pesos das alternativas. */
  app.get('/quiz', async (_request, reply): Promise<QuizDTO> => {
    const questions = await findActiveQuestions(app.db);

    // Cache curto: aguenta pico de tráfego e, ainda assim, uma mudança do
    // marketing aparece em no máximo 1 minuto.
    reply.header('Cache-Control', 'public, max-age=60');

    return {
      title: QUIZ_TITLE,
      questions: questions.map((q) => ({
        id: q.id,
        position: q.position,
        text: q.text,
        options: q.options.map(({ id, text }) => ({ id, text })),
      })),
    };
  });
};
