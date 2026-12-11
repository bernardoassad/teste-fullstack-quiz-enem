import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { BAND_KEYS } from '@quiz/shared';

export const bandEnum = pgEnum('band', BAND_KEYS);

/**
 * Perguntas do quiz. Ficam no banco para o marketing poder mudar o conteúdo
 * sem redeploy do front. `active` permite tirar uma pergunta do ar sem apagar
 * (as respostas antigas continuam apontando para ela).
 */
export const questions = pgTable(
  'questions',
  {
    id: serial('id').primaryKey(),
    position: smallint('position').notNull(),
    text: text('text').notNull(),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('questions_position_unique').on(t.position)],
);

export const options = pgTable(
  'options',
  {
    id: serial('id').primaryKey(),
    questionId: integer('question_id')
      .notNull()
      .references(() => questions.id, { onDelete: 'cascade' }),
    position: smallint('position').notNull(),
    text: text('text').notNull(),
    weight: smallint('weight').notNull(),
  },
  (t) => [
    unique('options_question_position_unique').on(t.questionId, t.position),
    check('options_weight_range', sql`${t.weight} BETWEEN 0 AND 100`),
    index('options_question_id_idx').on(t.questionId),
  ],
);

/**
 * Lead = pessoa que respondeu o quiz. Um lead por e-mail (deduplicação):
 * se a pessoa refizer o quiz, atualizamos as respostas e somamos uma tentativa.
 */
export const leads = pgTable(
  'leads',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 120 }).notNull(),
    email: varchar('email', { length: 254 }).notNull(),
    phone: varchar('phone', { length: 11 }).notNull(),
    score: smallint('score').notNull(),
    band: bandEnum('band').notNull(),
    attempts: integer('attempts').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('leads_email_unique').on(t.email),
    check('leads_score_range', sql`${t.score} BETWEEN 0 AND 100`),
    index('leads_band_idx').on(t.band),
    index('leads_created_at_idx').on(t.createdAt),
  ],
);

/**
 * Respostas de cada lead. Guardamos uma "foto" (snapshot) do texto e do peso
 * no momento da resposta: se o marketing editar a pergunta amanhã, o histórico
 * do lead continua mostrando exatamente o que ele viu e escolheu.
 */
export const leadAnswers = pgTable(
  'lead_answers',
  {
    id: serial('id').primaryKey(),
    leadId: uuid('lead_id')
      .notNull()
      .references(() => leads.id, { onDelete: 'cascade' }),
    questionId: integer('question_id')
      .notNull()
      .references(() => questions.id, { onDelete: 'restrict' }),
    optionId: integer('option_id')
      .notNull()
      .references(() => options.id, { onDelete: 'restrict' }),
    position: smallint('position').notNull(),
    questionText: text('question_text').notNull(),
    optionText: text('option_text').notNull(),
    weight: smallint('weight').notNull(),
  },
  (t) => [
    unique('lead_answers_lead_question_unique').on(t.leadId, t.questionId),
    index('lead_answers_lead_id_idx').on(t.leadId),
  ],
);

export const adminUsers = pgTable('admin_users', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 120 }).notNull(),
  email: varchar('email', { length: 254 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const questionsRelations = relations(questions, ({ many }) => ({
  options: many(options),
}));

export const optionsRelations = relations(options, ({ one }) => ({
  question: one(questions, { fields: [options.questionId], references: [questions.id] }),
}));

export const leadsRelations = relations(leads, ({ many }) => ({
  answers: many(leadAnswers),
}));

export const leadAnswersRelations = relations(leadAnswers, ({ one }) => ({
  lead: one(leads, { fields: [leadAnswers.leadId], references: [leads.id] }),
}));
