import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { CapturePage } from './features/quiz/CapturePage';
import { IntroPage } from './features/quiz/IntroPage';
import { QuestionPage } from './features/quiz/QuestionPage';
import { QuizProvider } from './features/quiz/QuizContext';
import { ResultPage } from './features/quiz/ResultPage';
import { ApiError } from './lib/api';
import { AuthProvider, RequireAuth } from './lib/auth';
import './index.css';

// A área admin (com Recharts) vira um arquivo separado: o aluno no celular
// baixa só o quiz, que é o que importa para a conversão.
const DashboardPage = lazy(() => import('./features/admin/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const LoginPage = lazy(() => import('./features/admin/LoginPage').then((m) => ({ default: m.LoginPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Não insiste em erro 4xx (não vai mudar tentando de novo); tenta 2x em falha de rede/5xx.
      retry: (failureCount, error) =>
        !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 2,
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <QuizProvider>
            <Suspense fallback={null}>
              <Routes>
                {/* Quiz público */}
                <Route path="/" element={<IntroPage />} />
                <Route path="/quiz" element={<QuestionPage />} />
                <Route path="/quiz/cadastro" element={<CapturePage />} />
                <Route path="/resultado" element={<ResultPage />} />

                {/* Área administrativa */}
                <Route path="/admin/login" element={<LoginPage />} />
                <Route
                  path="/admin"
                  element={
                    <RequireAuth>
                      <DashboardPage />
                    </RequireAuth>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </QuizProvider>
        </AuthProvider>
      </BrowserRouter>
      <Toaster position="top-center" richColors closeButton />
    </QueryClientProvider>
  </StrictMode>,
);
