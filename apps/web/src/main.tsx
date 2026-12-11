import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { DashboardPage } from './features/admin/DashboardPage';
import { LoginPage } from './features/admin/LoginPage';
import { CapturePage } from './features/quiz/CapturePage';
import { IntroPage } from './features/quiz/IntroPage';
import { QuestionPage } from './features/quiz/QuestionPage';
import { QuizProvider } from './features/quiz/QuizContext';
import { ResultPage } from './features/quiz/ResultPage';
import { ApiError } from './lib/api';
import { AuthProvider, RequireAuth } from './lib/auth';
import './index.css';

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
      <BrowserRouter>
        <AuthProvider>
          <QuizProvider>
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
          </QuizProvider>
        </AuthProvider>
      </BrowserRouter>
      <Toaster position="top-center" richColors closeButton />
    </QueryClientProvider>
  </StrictMode>,
);
