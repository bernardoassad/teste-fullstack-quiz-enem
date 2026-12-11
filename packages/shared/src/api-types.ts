import type { BandKey } from './bands';

/** Contratos da API (o que trafega no JSON). */

export interface QuizOptionDTO {
  id: number;
  text: string;
  // Repare: o peso NÃO vai para o cliente. Pontuação é assunto do servidor.
}

export interface QuizQuestionDTO {
  id: number;
  position: number;
  text: string;
  options: QuizOptionDTO[];
}

export interface QuizDTO {
  title: string;
  questions: QuizQuestionDTO[];
}

export interface AnswerSummaryDTO {
  questionId: number;
  question: string;
  option: string;
}

export interface ResultDTO {
  leadId: string;
  name: string;
  score: number;
  band: { key: BandKey; label: string; message: string };
  answers: AnswerSummaryDTO[];
}

export interface LeadListItemDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  score: number;
  band: BandKey;
  attempts: number;
  createdAt: string;
  updatedAt: string;
}

export interface LeadDetailDTO extends LeadListItemDTO {
  answers: (AnswerSummaryDTO & { weight: number; position: number })[];
}

export interface PaginatedDTO<T> {
  data: T[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface StatsDTO {
  total: number;
  averageScore: number;
  byBand: { band: BandKey; count: number }[];
  byDay: { date: string; count: number }[];
}

export interface AdminUserDTO {
  id: number;
  name: string;
  email: string;
}

/** O token NÃO vem no JSON: ele vai num cookie httpOnly que o JavaScript não lê. */
export interface LoginResponseDTO {
  expiresIn: number;
  user: AdminUserDTO;
}

export interface ApiErrorDTO {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}
