import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '@/components/Logo';

/** Moldura das telas públicas: cabeçalho simples e conteúdo centralizado. */
export function QuizShell({ children, header }: { children: ReactNode; header?: ReactNode }) {
  return (
    <div className="grid-paper min-h-dvh">
      <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 pb-10 pt-5 sm:px-8">
        <header className="mb-6 flex items-center justify-between gap-4">
          <Link to="/" aria-label="Início">
            <Logo />
          </Link>
          {header}
        </header>
        <main className="flex flex-1 flex-col">{children}</main>
      </div>
    </div>
  );
}
