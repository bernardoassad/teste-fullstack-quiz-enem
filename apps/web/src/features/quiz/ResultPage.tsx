import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BANDS, type BandKey } from '@quiz/shared';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/misc';
import { BAND_STYLE } from '@/lib/bands';
import { cn } from '@/lib/utils';
import { useQuizState } from './QuizContext';
import { QuizShell } from './QuizShell';

export function ResultPage() {
  const navigate = useNavigate();
  const { result, reset } = useQuizState();

  if (!result) return <Navigate to="/" replace />;

  const firstName = result.name.split(' ')[0];
  const style = BAND_STYLE[result.band.key];

  return (
    <QuizShell>
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="text-center"
      >
        <p className="font-semibold text-ink-soft">{firstName}, este é o seu diagnóstico</p>

        <ScoreRing score={result.score} color={style.color} />

        <span
          className="inline-flex items-center gap-2 rounded-full border-2 border-ink px-4 py-1.5 font-display text-lg font-extrabold shadow-pop"
          style={{ backgroundColor: style.color, color: 'white' }}
        >
          <span aria-hidden>{style.emoji}</span> {result.band.label}
        </span>

        <p className="mx-auto mt-5 max-w-md text-lg leading-relaxed text-ink">{result.band.message}</p>

        <BandScale score={result.score} current={result.band.key} />
      </motion.section>

      <Card className="mt-10 p-5 sm:p-6">
        <h2 className="font-display text-xl font-extrabold">Resumo das suas respostas</h2>
        <ol className="mt-4 divide-y divide-line">
          {result.answers.map((answer, i) => (
            <li key={answer.questionId} className="flex gap-3 py-3.5">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-ink text-xs font-bold text-white">
                {i + 1}
              </span>
              <div className="min-w-0">
                <p className="text-sm text-ink-soft">{answer.question}</p>
                <p className="mt-0.5 font-semibold">{answer.option}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <div className="mt-8 flex justify-center">
        <Button
          variant="outline"
          onClick={() => {
            reset();
            navigate('/quiz');
          }}
        >
          <RotateCcw className="h-4 w-4" /> Refazer o quiz
        </Button>
      </div>
    </QuizShell>
  );
}

/** Anel com a pontuação contando de 0 até o valor final. */
function ScoreRing({ score, color }: { score: number; color: string }) {
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const progress = useMotionValue(0);
  const dashOffset = useTransform(progress, (v) => circumference - (v / 100) * circumference);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const controls = animate(progress, score, {
      duration: 1.3,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    return () => controls.stop();
  }, [score, progress]);

  return (
    <div className="relative mx-auto my-6 h-48 w-48" role="img" aria-label={`Pontuação ${score} de 100`}>
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
        <circle cx="80" cy="80" r={radius} fill="white" stroke="#E4E1D8" strokeWidth="12" />
        <motion.circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          style={{ strokeDashoffset: dashOffset }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div>
          <span className="font-display text-6xl font-extrabold tabular-nums">{display}</span>
          <span className="block text-sm font-semibold text-ink-muted">de 100</span>
        </div>
      </div>
    </div>
  );
}

/** Régua com as 4 faixas e um marcador na pontuação do aluno. */
function BandScale({ score, current }: { score: number; current: BandKey }) {
  return (
    <div className="mx-auto mt-8 max-w-md" aria-hidden>
      <div className="relative">
        <div className="flex h-3 overflow-hidden rounded-full">
          {BANDS.map((band) => (
            <div
              key={band.key}
              style={{ flexGrow: band.max - band.min + 1, backgroundColor: BAND_STYLE[band.key].color }}
              className={cn('transition-opacity', band.key === current ? 'opacity-100' : 'opacity-30')}
            />
          ))}
        </div>
        <motion.div
          initial={{ left: '0%' }}
          animate={{ left: `${score}%` }}
          transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1] }}
          className="absolute -top-1.5 h-6 w-1.5 -translate-x-1/2 rounded-full border-2 border-white bg-ink"
        />
      </div>
      <div className="mt-2 flex text-[11px] font-semibold text-ink-muted">
        {BANDS.map((band) => (
          <span
            key={band.key}
            style={{ flexGrow: band.max - band.min + 1 }}
            className={cn('basis-0 text-center', band.key === current && 'text-ink')}
          >
            {band.label}
          </span>
        ))}
      </div>
    </div>
  );
}
