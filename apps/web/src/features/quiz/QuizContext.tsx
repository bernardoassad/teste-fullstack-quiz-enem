import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ResultDTO } from '@quiz/shared';

/**
 * Estado do quiz no navegador: só as escolhas do usuário (questionId → optionId)
 * e a pergunta atual. NADA de pontuação aqui — quem calcula é o servidor.
 *
 * Fica salvo no sessionStorage: se o aluno der F5 no meio do quiz, continua
 * de onde parou; ao fechar a aba, some.
 */

interface QuizProgress {
  answers: Record<number, number>;
  index: number;
}

interface QuizContextValue extends QuizProgress {
  selectOption: (questionId: number, optionId: number) => void;
  setIndex: (index: number) => void;
  result: ResultDTO | null;
  setResult: (result: ResultDTO) => void;
  reset: () => void;
}

const PROGRESS_KEY = 'quiz:progress';
const RESULT_KEY = 'quiz:result';
const EMPTY: QuizProgress = { answers: {}, index: 0 };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const QuizContext = createContext<QuizContextValue | null>(null);

export function QuizProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<QuizProgress>(() => read(PROGRESS_KEY, EMPTY));
  const [result, setResultState] = useState<ResultDTO | null>(() => read(RESULT_KEY, null));

  useEffect(() => {
    sessionStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  }, [progress]);

  const selectOption = useCallback((questionId: number, optionId: number) => {
    setProgress((p) => ({ ...p, answers: { ...p.answers, [questionId]: optionId } }));
  }, []);

  const setIndex = useCallback((index: number) => setProgress((p) => ({ ...p, index })), []);

  const setResult = useCallback((value: ResultDTO) => {
    sessionStorage.setItem(RESULT_KEY, JSON.stringify(value));
    setResultState(value);
  }, []);

  const reset = useCallback(() => {
    sessionStorage.removeItem(RESULT_KEY);
    setResultState(null);
    setProgress(EMPTY);
  }, []);

  const value = useMemo(
    () => ({ ...progress, selectOption, setIndex, result, setResult, reset }),
    [progress, selectOption, setIndex, result, setResult, reset],
  );

  return <QuizContext.Provider value={value}>{children}</QuizContext.Provider>;
}

export function useQuizState() {
  const ctx = useContext(QuizContext);
  if (!ctx) throw new Error('useQuizState precisa estar dentro de <QuizProvider>.');
  return ctx;
}
