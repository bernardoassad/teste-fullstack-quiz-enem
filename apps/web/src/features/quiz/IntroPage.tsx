import { motion } from 'framer-motion';
import { ArrowRight, Clock, ListChecks, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useQuizState } from './QuizContext';
import { QuizShell } from './QuizShell';
import { useQuizContent } from './useQuiz';

export function IntroPage() {
  const navigate = useNavigate();
  const { reset, answers } = useQuizState();
  const { data } = useQuizContent(); // já busca as perguntas enquanto o aluno lê a intro
  const hasProgress = Object.keys(answers).length > 0;

  const start = () => {
    reset();
    navigate('/quiz');
  };

  return (
    <QuizShell>
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="flex flex-1 flex-col justify-center py-6"
      >
        <span className="mb-5 inline-flex w-fit items-center gap-1.5 rounded-full border border-ink/10 bg-white px-3 py-1 text-xs font-semibold text-ink-soft">
          <Sparkles className="h-3.5 w-3.5 text-marker-strong" /> Diagnóstico gratuito
        </span>

        <h1 className="font-display text-[2.6rem] font-extrabold leading-[1.02] tracking-tight sm:text-6xl">
          Qual é a sua <span className="highlight">chance real</span> de passar no ENEM?
        </h1>

        <p className="mt-5 max-w-lg text-lg text-ink-soft">
          Responda {data?.questions.length ?? 10} perguntas rápidas sobre sua preparação e descubra em que ponto
          você está — e o que fazer agora para chegar na nota de corte.
        </p>

        <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-ink-soft">
          <li className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-ink" /> {data?.questions.length ?? 10} perguntas
          </li>
          <li className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-ink" /> cerca de 2 minutos
          </li>
        </ul>

        <div className="mt-9 flex flex-col gap-3 sm:flex-row">
          <Button variant="marker" size="lg" onClick={start} className="w-full sm:w-auto">
            Começar diagnóstico <ArrowRight className="h-5 w-5" />
          </Button>
          {hasProgress && (
            <Button variant="ghost" size="lg" onClick={() => navigate('/quiz')}>
              Continuar de onde parei
            </Button>
          )}
        </div>
      </motion.section>

      <p className="text-center text-xs text-ink-muted">
        Seus dados são usados só para enviar o resultado e falar com você sobre sua preparação.
      </p>
    </QuizShell>
  );
}
