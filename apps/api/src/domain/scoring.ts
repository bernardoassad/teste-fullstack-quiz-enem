import { getBandForScore, type Band } from '@quiz/shared';

/**
 * Regra de negócio central, sem I/O: recebe as perguntas ativas (com pesos)
 * e as respostas do usuário, valida a consistência e calcula a pontuação.
 * Por ser uma função pura, é fácil de testar e não depende do banco.
 */

export interface ScoringOption {
  id: number;
  text: string;
  weight: number;
}

export interface ScoringQuestion {
  id: number;
  position: number;
  text: string;
  options: ScoringOption[];
}

export interface Answer {
  questionId: number;
  optionId: number;
}

export interface ScoredAnswer {
  questionId: number;
  optionId: number;
  position: number;
  questionText: string;
  optionText: string;
  weight: number;
}

export interface ScoreResult {
  score: number;
  rawScore: number;
  maxScore: number;
  band: Band;
  answers: ScoredAnswer[];
}

/** Erro de regra de negócio nas respostas (vira HTTP 422). */
export class InvalidAnswersError extends Error {
  constructor(
    message: string,
    public readonly details: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = 'InvalidAnswersError';
  }
}

export function calculateScore(questions: ScoringQuestion[], answers: Answer[]): ScoreResult {
  if (questions.length === 0) {
    throw new InvalidAnswersError('O quiz não tem perguntas ativas.');
  }

  const byQuestion = new Map(questions.map((q) => [q.id, q]));
  const seen = new Set<number>();
  const problems: string[] = [];
  const scored: ScoredAnswer[] = [];

  for (const answer of answers) {
    const question = byQuestion.get(answer.questionId);
    if (!question) {
      problems.push(`A pergunta ${answer.questionId} não existe ou não está ativa.`);
      continue;
    }
    if (seen.has(answer.questionId)) {
      problems.push(`A pergunta ${question.position} foi respondida mais de uma vez.`);
      continue;
    }
    seen.add(answer.questionId);

    const option = question.options.find((o) => o.id === answer.optionId);
    if (!option) {
      problems.push(`A alternativa ${answer.optionId} não pertence à pergunta ${question.position}.`);
      continue;
    }

    scored.push({
      questionId: question.id,
      optionId: option.id,
      position: question.position,
      questionText: question.text,
      optionText: option.text,
      weight: option.weight,
    });
  }

  const missing = questions.filter((q) => !seen.has(q.id)).map((q) => q.position);
  if (missing.length > 0) {
    problems.push(`Faltou responder: pergunta(s) ${missing.sort((a, b) => a - b).join(', ')}.`);
  }

  if (problems.length > 0) {
    throw new InvalidAnswersError('As respostas enviadas não batem com o quiz atual.', {
      answers: problems,
    });
  }

  const rawScore = scored.reduce((sum, a) => sum + a.weight, 0);
  // Pontuação máxima possível = soma do maior peso de cada pergunta ativa.
  const maxScore = questions.reduce((sum, q) => sum + Math.max(...q.options.map((o) => o.weight)), 0);

  // Normalizamos para 0–100. Com o conteúdo atual o máximo já é 100, então
  // score === rawScore. Mas se o marketing mudar pesos ou adicionar perguntas,
  // a escala continua 0–100 e as faixas continuam valendo.
  const score = maxScore === 0 ? 0 : Math.min(100, Math.round((rawScore / maxScore) * 100));

  return {
    score,
    rawScore,
    maxScore,
    band: getBandForScore(score),
    answers: scored.sort((a, b) => a.position - b.position),
  };
}
