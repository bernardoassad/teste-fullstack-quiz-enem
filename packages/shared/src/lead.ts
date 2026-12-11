import { z } from 'zod';
import { BAND_KEYS } from './bands';
import { isValidBrazilianPhone, normalizePhone } from './phone';

/**
 * Schemas compartilhados: o MESMO schema valida o formulário no navegador
 * e o corpo da requisição na API. O backend nunca confia no front, mas os
 * dois falam a mesma língua e as mensagens de erro são iguais.
 */

export const leadContactSchema = z.object({
  name: z
    .string({ required_error: 'Informe seu nome.' })
    .trim()
    .min(3, 'O nome precisa ter pelo menos 3 caracteres.')
    .max(120, 'O nome pode ter no máximo 120 caracteres.')
    .regex(/^[\p{L}\s'.-]+$/u, 'Use apenas letras no nome.'),
  email: z
    .string({ required_error: 'Informe seu e-mail.' })
    .trim()
    .toLowerCase()
    .max(254, 'E-mail muito longo.')
    .email('Informe um e-mail válido.'),
  phone: z
    .string({ required_error: 'Informe seu telefone.' })
    .refine(isValidBrazilianPhone, 'Informe um telefone válido com DDD.')
    .transform(normalizePhone),
});

export const answerSchema = z.object({
  questionId: z.number().int().positive(),
  optionId: z.number().int().positive(),
});

export const submitLeadSchema = leadContactSchema.extend({
  answers: z
    .array(answerSchema, { required_error: 'Envie as respostas do quiz.' })
    .min(1, 'Envie as respostas do quiz.')
    .max(50),
});

export type LeadContactInput = z.input<typeof leadContactSchema>;
export type SubmitLeadInput = z.input<typeof submitLeadSchema>;
export type SubmitLeadData = z.output<typeof submitLeadSchema>;

export const listLeadsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  band: z.enum(BAND_KEYS).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListLeadsQuery = z.input<typeof listLeadsQuerySchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe a senha.').max(200),
});

export type LoginInput = z.input<typeof loginSchema>;
