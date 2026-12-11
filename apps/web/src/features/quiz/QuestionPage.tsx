import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { cn } from '@/lib/utils';
import { QuizShell } from './QuizShell';
import { useQuizProgress } from './useQuiz';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const AUTO_ADVANCE_MS = 320;

export function QuestionPage() {
  const navigate = useNavigate();
  const { content, questions, state } = useQuizProgress();
  const [direction, setDirection] = useState<1 | -1>(1);
  const timer = useRef<number>();

  const total = questions.length;
  const index = Math.min(state.index, Math.max(total - 1, 0));
  const question = questions[index];
  const selected = question ? state.answers[question.id] : undefined;
  const isLast = index === total - 1;

  // Id da pergunta que está na tela AGORA. Durante a animação de saída, a pergunta
  // anterior ainda existe no DOM por ~200 ms; um toque rápido nela seria ignorado.
  const currentQuestionId = useRef<number>();
  currentQuestionId.current = question?.id;

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const goNext = useCallback(() => {
    window.clearTimeout(timer.current);
    if (isLast) {
      navigate('/quiz/cadastro');
      return;
    }
    setDirection(1);
    state.setIndex(index + 1);
  }, [index, isLast, navigate, state]);

  const goBack = () => {
    window.clearTimeout(timer.current);
    if (index === 0) {
      navigate('/');
      return;
    }
    setDirection(-1);
    state.setIndex(index - 1);
  };

  const choose = useCallback(
    (questionId: number, optionId: number) => {
      if (questionId !== currentQuestionId.current) return;
      state.selectOption(questionId, optionId);
      // Avança sozinho depois de um instante, para o aluno ver o que marcou.
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(goNext, AUTO_ADVANCE_MS);
    },
    [state, goNext],
  );

  // Atalho de teclado: 1–5 ou A–E escolhem a alternativa.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!question || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toUpperCase();
      const pos = /^[1-9]$/.test(key) ? Number(key) - 1 : LETTERS.indexOf(key);
      const option = question.options[pos];
      if (option) choose(question.id, option.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [question, choose]);

  if (content.isPending) {
    return (
      <QuizShell>
        <div className="space-y-4" aria-label="Carregando perguntas">
          <Skeleton className="h-2 w-full" />
          <Skeleton className="mt-8 h-10 w-4/5" />
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-2xl" />
          ))}
        </div>
      </QuizShell>
    );
  }

  if (content.isError || !question) {
    return (
      <QuizShell>
        <ErrorState
          message="Não conseguimos carregar as perguntas agora. Confira sua conexão."
          onRetry={() => content.refetch()}
        />
      </QuizShell>
    );
  }

  const progress = ((index + (selected ? 1 : 0)) / total) * 100;

  return (
    <QuizShell>
      {/* Progresso */}
      <div className="mb-8">
        <div className="mb-2 flex items-center justify-between text-sm font-semibold">
          <span aria-live="polite">
            Pergunta {index + 1} <span className="text-ink-muted">de {total}</span>
          </span>
          <span className="text-ink-muted">{Math.round(progress)}%</span>
        </div>
        <div
          className="h-2.5 overflow-hidden rounded-full bg-ink/10"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={index + 1}
          aria-label={`Pergunta ${index + 1} de ${total}`}
        >
          <motion.div
            className="h-full rounded-full bg-ink"
            initial={false}
            animate={{ width: `${progress}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          />
        </div>
      </div>

      {/* Pergunta (desliza para o lado conforme avança/volta) */}
      <div className="relative flex-1">
        <AnimatePresence mode="wait" custom={direction} initial={false}>
          <motion.section
            key={question.id}
            custom={direction}
            initial={{ opacity: 0, x: direction * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -40 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            <h1 id="question-title" className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">
              {question.text}
            </h1>

            <div role="radiogroup" aria-labelledby="question-title" className="mt-7 space-y-3">
              {question.options.map((option, i) => {
                const isSelected = option.id === selected;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => choose(question.id, option.id)}
                    className={cn(
                      'group flex w-full items-center gap-4 rounded-2xl border-2 bg-white px-4 py-4 text-left transition-all sm:px-5',
                      isSelected
                        ? 'border-ink bg-marker-soft shadow-pop'
                        : 'border-line hover:-translate-y-0.5 hover:border-ink/40 hover:shadow-card',
                    )}
                  >
                    <span
                      className={cn(
                        'grid h-9 w-9 shrink-0 place-items-center rounded-lg border-2 text-sm font-bold transition-colors',
                        isSelected ? 'border-ink bg-ink text-marker' : 'border-line text-ink-soft group-hover:border-ink/40',
                      )}
                    >
                      {isSelected ? <Check className="h-4 w-4" strokeWidth={3} /> : LETTERS[i]}
                    </span>
                    <span className="text-base font-medium leading-snug sm:text-lg">{option.text}</span>
                  </button>
                );
              })}
            </div>
          </motion.section>
        </AnimatePresence>
      </div>

      {/* Navegação */}
      <nav className="mt-8 flex items-center justify-between gap-3">
        <Button variant="ghost" onClick={goBack}>
          <ArrowLeft className="h-4 w-4" /> Voltar
        </Button>
        {selected !== undefined && (
          <Button onClick={goNext}>
            {isLast ? 'Ver meu resultado' : 'Próxima'} <ArrowRight className="h-4 w-4" />
          </Button>
        )}
      </nav>
      <p className="mt-4 hidden text-center text-xs text-ink-muted sm:block">
        Dica: use as teclas <kbd className="font-semibold">A</kbd>–<kbd className="font-semibold">E</kbd> para responder.
      </p>
    </QuizShell>
  );
}
