import { describe, expect, it } from 'vitest';
import { QUIZ_CONTENT } from '../db/seed-data';
import { calculateScore, InvalidAnswersError, type ScoringQuestion } from './scoring';

// Monta as 10 perguntas reais do anexo com ids previsíveis:
// pergunta N tem id N; alternativa M da pergunta N tem id N*100 + M.
const QUESTIONS: ScoringQuestion[] = QUIZ_CONTENT.map((q, qi) => ({
  id: qi + 1,
  position: qi + 1,
  text: q.text,
  options: q.options.map(([text, weight], oi) => ({ id: (qi + 1) * 100 + oi + 1, text, weight })),
}));

/** Responde todas as perguntas escolhendo a alternativa de índice dado por `pick`. */
function answerAll(pick: (q: ScoringQuestion) => number) {
  return QUESTIONS.map((q) => ({ questionId: q.id, optionId: q.options[pick(q)]!.id }));
}

describe('calculateScore', () => {
  it('soma 100 quando todas as respostas têm o peso máximo', () => {
    const result = calculateScore(QUESTIONS, answerAll((q) => q.options.length - 1));
    expect(result.rawScore).toBe(100);
    expect(result.maxScore).toBe(100);
    expect(result.score).toBe(100);
    expect(result.band.key).toBe('RETA_FINAL');
  });

  it('dá a pontuação mínima possível (8) escolhendo sempre a primeira alternativa', () => {
    // Pesos mínimos do anexo: Q1=2, Q6=2, Q8=2, Q10=2 e o resto 0 => 8
    const result = calculateScore(QUESTIONS, answerAll(() => 0));
    expect(result.score).toBe(8);
    expect(result.band.key).toBe('PONTO_DE_PARTIDA');
  });

  it('calcula um cenário misto e devolve a faixa certa', () => {
    // Todas com a 2ª alternativa: 5+4+3+3+3+5+3+5+3+5 = 39
    const result = calculateScore(QUESTIONS, answerAll(() => 1));
    expect(result.score).toBe(39);
    expect(result.band.key).toBe('EM_CONSTRUCAO');
  });

  it('não depende da ordem em que as respostas chegam e devolve o resumo ordenado', () => {
    const answers = answerAll(() => 2).reverse();
    const result = calculateScore(QUESTIONS, answers);
    expect(result.answers.map((a) => a.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(result.answers[0]).toMatchObject({
      questionText: 'Em que etapa dos estudos você está?',
      optionText: 'Já terminei o ensino médio e estudo por conta',
      weight: 7,
    });
  });

  it('rejeita quando falta responder alguma pergunta', () => {
    const answers = answerAll(() => 0).slice(0, 9);
    expect(() => calculateScore(QUESTIONS, answers)).toThrow(InvalidAnswersError);
    try {
      calculateScore(QUESTIONS, answers);
    } catch (err) {
      expect((err as InvalidAnswersError).details.answers?.join()).toContain('pergunta(s) 10');
    }
  });

  it('rejeita alternativa que pertence a outra pergunta (tentativa de forjar peso)', () => {
    const answers = answerAll(() => 0);
    // Pergunta 2 respondida com a alternativa de peso 10 da pergunta 1
    answers[1] = { questionId: 2, optionId: 104 };
    expect(() => calculateScore(QUESTIONS, answers)).toThrow(/não batem/);
  });

  it('rejeita pergunta respondida duas vezes', () => {
    const answers = [...answerAll(() => 0), { questionId: 1, optionId: 104 }];
    expect(() => calculateScore(QUESTIONS, answers)).toThrow(InvalidAnswersError);
  });

  it('rejeita pergunta inexistente', () => {
    const answers = [...answerAll(() => 0), { questionId: 999, optionId: 1 }];
    expect(() => calculateScore(QUESTIONS, answers)).toThrow(InvalidAnswersError);
  });

  it('normaliza para 0–100 se o conteúdo mudar e a soma máxima deixar de ser 100', () => {
    const twoQuestions: ScoringQuestion[] = [
      { id: 1, position: 1, text: 'A', options: [{ id: 1, text: 'x', weight: 0 }, { id: 2, text: 'y', weight: 20 }] },
      { id: 2, position: 2, text: 'B', options: [{ id: 3, text: 'x', weight: 0 }, { id: 4, text: 'y', weight: 20 }] },
    ];
    const result = calculateScore(twoQuestions, [
      { questionId: 1, optionId: 2 },
      { questionId: 2, optionId: 3 },
    ]);
    expect(result.rawScore).toBe(20);
    expect(result.maxScore).toBe(40);
    expect(result.score).toBe(50);
  });
});
