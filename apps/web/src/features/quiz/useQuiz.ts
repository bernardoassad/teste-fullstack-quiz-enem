import { useQuery } from '@tanstack/react-query';
import type { QuizDTO } from '@quiz/shared';
import { api } from '@/lib/api';
import { useQuizState } from './QuizContext';

/** Busca as perguntas no backend (conteúdo editável sem redeploy do front). */
export function useQuizContent() {
  return useQuery({
    queryKey: ['quiz'],
    queryFn: ({ signal }) => api<QuizDTO>('/api/quiz', { signal }),
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Junta o conteúdo do servidor com as escolhas salvas. Se o marketing tiver
 * mudado o quiz no meio da sessão, respostas de perguntas/alternativas que não
 * existem mais são simplesmente ignoradas.
 */
export function useQuizProgress() {
  const content = useQuizContent();
  const state = useQuizState();
  const questions = content.data?.questions ?? [];

  const validAnswers = questions
    .filter((q) => q.options.some((o) => o.id === state.answers[q.id]))
    .map((q) => ({ questionId: q.id, optionId: state.answers[q.id]! }));

  return {
    content,
    questions,
    state,
    validAnswers,
    isComplete: questions.length > 0 && validAnswers.length === questions.length,
  };
}
