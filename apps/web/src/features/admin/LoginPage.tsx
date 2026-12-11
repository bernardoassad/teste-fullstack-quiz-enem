import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { LockKeyhole } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import type { z } from 'zod';
import { loginSchema, type LoginResponseDTO } from '@quiz/shared';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { Card } from '@/components/ui/misc';
import { api, ApiError } from '@/lib/api';
import { useAuth, useMe } from '@/lib/auth';

type LoginForm = z.input<typeof loginSchema>;

export function LoginPage() {
  const { signIn } = useAuth();
  const me = useMe();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/admin';

  const form = useForm<LoginForm, unknown, z.output<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors } = form.formState;

  const login = useMutation({
    mutationFn: (data: z.output<typeof loginSchema>) =>
      api<LoginResponseDTO>('/api/auth/login', { method: 'POST', body: data }),
    onSuccess: (response) => {
      signIn(response);
      navigate(redirectTo, { replace: true });
    },
    onError: (error) => {
      const message = error instanceof ApiError ? error.message : 'Não foi possível entrar.';
      form.setError('password', { message });
      if (error instanceof ApiError && error.status === 429) toast.error(message);
    },
  });

  // Já tem sessão válida (cookie): vai direto para o painel.
  if (me.data) return <Navigate to={redirectTo} replace />;

  return (
    <div className="grid-paper grid min-h-dvh place-items-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <Card className="p-6 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-marker">
              <LockKeyhole className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-xl font-extrabold">Área do time</h1>
              <p className="text-sm text-ink-soft">Entre para ver os leads do quiz</p>
            </div>
          </div>

          <form noValidate onSubmit={form.handleSubmit((data) => login.mutate(data))} className="space-y-4">
            <Field id="email" label="E-mail" error={errors.email?.message}>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                aria-invalid={!!errors.email}
                {...form.register('email')}
              />
            </Field>
            <Field id="password" label="Senha" error={errors.password?.message}>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                aria-invalid={!!errors.password}
                {...form.register('password')}
              />
            </Field>
            <Button type="submit" className="w-full" size="lg" loading={login.isPending}>
              Entrar
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
