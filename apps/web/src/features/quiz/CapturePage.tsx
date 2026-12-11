import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, Lock, PartyPopper } from 'lucide-react';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import type { z } from 'zod';
import { formatPhone, leadContactSchema, type ResultDTO } from '@quiz/shared';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { Card, Skeleton } from '@/components/ui/misc';
import { api, ApiError } from '@/lib/api';
import { QuizShell } from './QuizShell';
import { useQuizProgress } from './useQuiz';

type FormInput = z.input<typeof leadContactSchema>;
type FormOutput = z.output<typeof leadContactSchema>;
const FIELDS = ['name', 'email', 'phone'] as const;

export function CapturePage() {
  const navigate = useNavigate();
  const { content, questions, state, validAnswers, isComplete } = useQuizProgress();

  const form = useForm<FormInput, unknown, FormOutput>({
    // O MESMO schema que a API usa. Validação aparece ao sair do campo.
    resolver: zodResolver(leadContactSchema),
    mode: 'onTouched',
    defaultValues: { name: '', email: '', phone: '' },
  });
  const { errors } = form.formState;

  const submit = useMutation({
    mutationFn: (contact: FormOutput) =>
      api<ResultDTO>('/api/leads', { method: 'POST', body: { ...contact, answers: validAnswers } }),
    onSuccess: (result) => {
      state.setResult(result);
      navigate('/resultado', { replace: true });
    },
    onError: (error) => {
      if (!(error instanceof ApiError)) {
        toast.error('Algo deu errado. Tente novamente.');
        return;
      }
      if (error.status === 400 && error.details) {
        // Erros do servidor caem no campo certo, igual aos do navegador.
        for (const field of FIELDS) {
          const message = error.details[field]?.[0];
          if (message) form.setError(field, { message }, { shouldFocus: true });
        }
        return;
      }
      if (error.status === 422) {
        // O quiz mudou enquanto a pessoa respondia: recomeça a partir do que falta.
        toast.error('O quiz foi atualizado. Confira as perguntas e envie de novo.');
        state.setIndex(0);
        navigate('/quiz');
        return;
      }
      toast.error(error.message);
    },
  });

  // Ao chegar aqui, rola para o topo (no celular o teclado costuma deixar a tela deslocada).
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  if (content.isPending) {
    return (
      <QuizShell>
        <Skeleton className="h-72 w-full rounded-2xl" />
      </QuizShell>
    );
  }

  // Sem todas as respostas não há o que enviar: volta para o quiz.
  if (!isComplete) {
    const firstMissing = questions.findIndex((q) => !validAnswers.some((a) => a.questionId === q.id));
    return <RedirectToQuestion index={Math.max(firstMissing, 0)} />;
  }

  return (
    <QuizShell>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex flex-1 flex-col justify-center"
      >
        <div className="mb-6">
          <span className="mb-4 grid h-12 w-12 place-items-center rounded-2xl border-2 border-ink bg-marker shadow-pop">
            <PartyPopper className="h-6 w-6" />
          </span>
          <h1 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">
            Seu diagnóstico está <span className="highlight">pronto!</span>
          </h1>
          <p className="mt-3 text-ink-soft">
            Diga para quem é o resultado. Usamos esses dados para te mandar dicas de preparação.
          </p>
        </div>

        <Card className="p-5 sm:p-7">
          <form noValidate onSubmit={form.handleSubmit((data) => submit.mutate(data))} className="space-y-5">
            <Field id="name" label="Nome" error={errors.name?.message}>
              <Input
                id="name"
                autoComplete="name"
                placeholder="Como você se chama?"
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? 'name-error' : undefined}
                {...form.register('name')}
              />
            </Field>

            <Field id="email" label="E-mail" error={errors.email?.message}>
              <Input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="voce@email.com"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined}
                {...form.register('email')}
              />
            </Field>

            <Field id="phone" label="Telefone (WhatsApp)" error={errors.phone?.message} hint="Com DDD">
              <Controller
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    placeholder="(11) 98765-4321"
                    aria-invalid={!!errors.phone}
                    aria-describedby={errors.phone ? 'phone-error' : undefined}
                    {...field}
                    // Máscara enquanto digita; o backend recebe e normaliza para só dígitos.
                    onChange={(e) => field.onChange(formatPhone(e.target.value))}
                  />
                )}
              />
            </Field>

            <Button type="submit" variant="marker" size="lg" className="w-full" loading={submit.isPending}>
              {submit.isPending ? 'Calculando seu resultado…' : 'Ver meu resultado'}
            </Button>

            <p className="flex items-center justify-center gap-1.5 text-xs text-ink-muted">
              <Lock className="h-3.5 w-3.5" /> Não compartilhamos seus dados com terceiros.
            </p>
          </form>
        </Card>

        <Button
          variant="ghost"
          className="mx-auto mt-4"
          onClick={() => {
            state.setIndex(questions.length - 1);
            navigate('/quiz');
          }}
        >
          <ArrowLeft className="h-4 w-4" /> Revisar respostas
        </Button>
      </motion.div>
    </QuizShell>
  );
}

/** Manda de volta para a primeira pergunta sem resposta (efeito, não durante o render). */
function RedirectToQuestion({ index }: { index: number }) {
  const navigate = useNavigate();
  const { state } = useQuizProgress();
  useEffect(() => {
    state.setIndex(index);
    navigate('/quiz', { replace: true });
  }, [index, navigate, state]);
  return null;
}
