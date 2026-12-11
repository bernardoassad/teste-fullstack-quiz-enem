# Quiz de diagnóstico ENEM

Quiz público **"Qual é a sua chance real de passar no ENEM?"** com captura de lead, mais a **área interna** onde o time comercial acompanha os leads.

![Quiz no celular](docs/quiz-mobile.png)

| Dashboard do admin | Detalhe do lead |
| --- | --- |
| ![Dashboard](docs/admin-dashboard.png) | ![Detalhe](docs/admin-detalhe.png) |

## Sumário

- [O que tem aqui](#o-que-tem-aqui)
- [Como rodar localmente](#como-rodar-localmente)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Acesso ao admin](#acesso-ao-admin)
- [API](#api)
- [Testes](#testes)
- [Decisões técnicas](#decisões-técnicas)
- [O que eu faria com mais tempo](#o-que-eu-faria-com-mais-tempo)

## O que tem aqui

**Obrigatórios**

- Quiz com intro, 10 perguntas uma por vez, indicador "Pergunta X de 10", voltar e trocar a resposta.
- Perguntas vêm da API (o front não tem nenhum texto de pergunta fixo).
- Formulário de captura **depois** das perguntas e **antes** do resultado, com validação no front e no back.
- Pontuação **calculada no servidor**, faixa de diagnóstico e resumo das respostas.
- Admin com login (usuário criado pelo seed), listagem, busca por nome/e-mail, filtro por faixa e drawer com todas as respostas do lead.
- Rotas do admin protegidas **no backend** (JWT em cookie `httpOnly`); o front só esconde a navegação.
- Postgres com migration e seed.

**Diferenciais que entraram**

- Dashboard: total, leads de hoje e dos últimos 7 dias, média, leads por dia (14 dias) e distribuição por faixa.
- Exportação CSV (respeita os filtros da tela e abre certo no Excel em português).
- Deduplicação por e-mail + rate limit no envio do lead e no login.
- Mobile first: o quiz foi desenhado para celular; no admin, a tabela vira lista de cartões.
- Visual próprio ("marca-texto" de caderno de estudos), transições entre perguntas, avanço automático ao escolher e atalhos de teclado (A–E).

**Deploy:** um serviço no Railway (API servindo o front) + Postgres. Veja [Deploy](#deploy).

## Como rodar localmente

Pré-requisitos: **Node 20+** e **Docker** (só para o Postgres, que sobe na porta **5433** para não brigar com um Postgres local na 5432; se preferir usar o seu, aponte o `DATABASE_URL` para ele).

```bash
# 1. Dependências (monorepo com npm workspaces)
npm install

# 2. Variáveis de ambiente
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env

# 3. Sobe o Postgres, aplica a migration e roda o seed (perguntas + admin)
npm run setup

# 4. Sobe API (http://localhost:3333) e front (http://localhost:5173) juntos
npm run dev
```

Abra **http://localhost:5173** para o quiz e **http://localhost:5173/admin** para a área do time.

Comandos úteis:

| Comando | O que faz |
| --- | --- |
| `npm run dev` | API + front com recarregamento automático |
| `npm test` | Testes do pacote compartilhado e da API (precisa do Postgres no ar) |
| `npm run typecheck` | Checagem de tipos em todos os pacotes |
| `npm run build` | Build de produção da API (`apps/api/dist`) e do front (`apps/web/dist`) |
| `npm run db:migrate` / `npm run db:seed` | Migration e seed separados (o seed pode rodar quantas vezes quiser) |
| `npm run db:seed:demo` | Cria ~40 leads fictícios (`@exemplo.com.br`) para ver o admin cheio. Pode rodar de novo: recria só os fictícios |

## Variáveis de ambiente

**API (`apps/api/.env`)**

| Variável | Obrigatória | Exemplo / padrão | Para que serve |
| --- | --- | --- | --- |
| `DATABASE_URL` | sim | `postgresql://postgres:postgres@localhost:5433/quiz_enem` | Banco principal |
| `DATABASE_URL_TEST` | só nos testes | `postgresql://postgres:postgres@localhost:5433/quiz_enem_test` | Banco dos testes (é apagado a cada execução) |
| `JWT_SECRET` | sim | mín. 16 caracteres | Assina o token da sessão do admin (que vai no cookie) |
| `PORT` | não | `3333` | Porta da API |
| `CORS_ORIGIN` | não | `http://localhost:5173` | Origens liberadas (separe várias por vírgula) |
| `JWT_EXPIRES_IN_SECONDS` | não | `28800` (8h) | Validade da sessão do admin |
| `RATE_LIMIT_ENABLED` | não | `true` | Liga/desliga o rate limit |
| `WEB_DIST_DIR` | não | `apps/web/dist` | Se definido, a API também serve o front compilado (usado no deploy) |
| `SEED_DEMO` | não | `false` | `true` faz o start criar os leads fictícios de demonstração |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | não | ver abaixo | Usuário criado pelo seed |

A API valida as variáveis ao subir: se faltar alguma obrigatória, ela nem inicia e diz qual falta.

**Front (`apps/web/.env`)**

| Variável | Padrão | Para que serve |
| --- | --- | --- |
| `VITE_API_URL` | vazio | URL da API em produção. Em dev fica vazio: o Vite encaminha `/api` para `localhost:3333`. |

## Acesso ao admin

| E-mail | Senha |
| --- | --- |
| `admin@quiz.com` | `Admin@123` |

Dá para trocar pelas variáveis `ADMIN_*` antes de rodar o seed.

## API

Base: `/api`. Erros sempre no mesmo formato:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Dados inválidos.", "details": { "email": ["Informe um e-mail válido."] } } }
```

| Método | Rota | Auth | Respostas |
| --- | --- | --- | --- |
| `GET` | `/quiz` | — | `200` título e perguntas com alternativas (**sem os pesos**) |
| `POST` | `/leads` | — | `201` lead novo · `200` e-mail já existia (atualizado) · `400` dados inválidos · `422` respostas não batem com o quiz · `429` excesso de envios |
| `POST` | `/auth/login` | — | `200` usuário + grava o cookie `quiz_admin` · `400` · `401` credenciais erradas · `429` |
| `POST` | `/auth/logout` | — | `204` apaga o cookie |
| `GET` | `/auth/me` | cookie | `200` usuário logado · `401` |
| `GET` | `/admin/leads?search=&band=&page=&pageSize=` | cookie | `200` lista paginada · `400` filtro inválido · `401` |
| `GET` | `/admin/leads/:id` | cookie | `200` lead + respostas · `400` id malformado · `404` |
| `GET` | `/admin/leads/export?search=&band=` | cookie | `200` CSV |
| `GET` | `/admin/stats` | cookie | `200` números do dashboard |
| `GET` | `/health` | — | `200` |

Exemplo de envio de lead:

```json
POST /api/leads
{
  "name": "Maria Silva",
  "email": "maria@email.com",
  "phone": "(11) 98765-4321",
  "answers": [{ "questionId": 1, "optionId": 4 }, { "questionId": 2, "optionId": 8 }]
}
```

## Testes

```bash
npm test
```

- **`packages/shared`**: faixas (inclusive as bordas 30/31, 55/56, 80/81), validação de nome, e-mail e telefone com DDD.
- **`apps/api/src/domain`**: cálculo da pontuação (máximo, mínimo, cenário misto, resposta faltando, alternativa de outra pergunta, pergunta repetida, normalização).
- **`apps/api/test`**: integração com Postgres de verdade via `app.inject` (sem abrir porta): quiz sem pesos, envio 201/200/400/422, score enviado pelo cliente ignorado, busca, filtro, paginação, detalhe, CSV, stats, 401 em todas as rotas de admin, cookie de sessão (`httpOnly`, `SameSite=Strict`, token fora do JSON), logout, token adulterado e rate limit.

Também rodei o fluxo completo num navegador (Playwright): responder, voltar e trocar resposta, F5 no meio do quiz, erros do formulário, resultado, login, busca, filtro, drawer, CSV e sessão inválida.

## Decisões técnicas

**Estrutura: monorepo com 3 pacotes**

```
packages/shared   → schemas Zod, faixas e tipos da API (usados pelo front E pelo back)
apps/api          → Fastify + Drizzle + Postgres
apps/web          → React + Vite + Tailwind
```

O pacote `shared` é o ponto central: **o mesmo schema Zod valida o formulário no navegador e o corpo da requisição na API**. As regras não divergem e as mensagens de erro são iguais nos dois lados. As faixas também moram só ali.

**A pontuação é segredo do servidor.** `GET /quiz` não devolve os pesos. O cliente manda só `questionId` e `optionId`; a API lê os pesos atuais do banco, confere se cada alternativa pertence à pergunta, se todas foram respondidas uma única vez, e só então calcula. Um `score` enviado pelo cliente é simplesmente ignorado (tem teste para isso).

**A regra de negócio é uma função pura** (`apps/api/src/domain/scoring.ts`): recebe perguntas e respostas e devolve pontuação e faixa, sem tocar no banco. Por isso dá para testá-la em milissegundos.

**Pontuação normalizada.** `score = round(soma / somaMáxima × 100)`. Com o conteúdo atual a soma máxima é 100, então o resultado é igual à soma pura. Se o marketing mudar pesos ou adicionar uma pergunta, a escala continua 0–100 e as faixas continuam fazendo sentido.

**Modelagem**

- `questions` (com `active` e `position`) e `options` (com `weight` e `CHECK 0–100`): o marketing tira uma pergunta do ar sem apagar o histórico.
- `leads`: `email` único, `score` com `CHECK`, `band` como `enum` do Postgres e índices em `band` e `created_at` (os filtros e a ordenação do admin).
- `lead_answers` guarda uma **cópia** do texto da pergunta, do texto da alternativa e do peso no momento da resposta. Se o marketing reescrever uma pergunta amanhã, o lead continua mostrando exatamente o que viu e escolheu.
- A faixa é gravada no lead (e não calculada na hora da consulta) para o filtro usar índice.
- Lead + respostas são gravados **numa transação**: ou entra tudo, ou nada.

**Deduplicação por e-mail.** Se a mesma pessoa refizer o quiz, o lead é atualizado (novas respostas, nova pontuação e `attempts + 1`) em vez de duplicar. Para o comercial, uma pessoa = uma linha. A API responde `201` quando cria e `200` quando atualiza. Para saber qual dos dois aconteceu numa única consulta, uso um truque do Postgres: `xmax = 0` no `RETURNING` do upsert.

**Status HTTP.** `400` para dado malformado (Zod), `422` para dado bem formado que viola a regra do quiz, `401` sem login, `404` não encontrado, `429` rate limit. Um único error handler traduz os erros; as rotas só lançam exceções.

**Segurança**

- Senha com bcrypt; login com a mesma mensagem e tempo parecido para "e-mail não existe" e "senha errada" (não revela quem é admin).
- Hook de autenticação registrado no **plugin inteiro** de `/api/admin`: uma rota nova de admin já nasce protegida.
- Sessão num cookie `httpOnly` (o JavaScript não lê o token), `Secure` em HTTPS, `SameSite=Strict` (outro site não consegue usar a sessão: proteção contra CSRF) e `Path=/api`. O token nunca aparece no corpo das respostas, e o logout apaga o cookie no servidor.
- Rate limit: 10 envios de lead a cada 10 min por IP e 5 tentativas de login por minuto.
- Busca com `%` e `_` escapados (a busca do usuário não vira curinga do LIKE) e queries parametrizadas pelo ORM.
- CSV protegido contra *CSV injection* (célula começando com `=`, `+`, `-` ou `@` vira texto).

**Stack.** Usei praticamente a mesma do time (React 18, TS, Vite, Tailwind, Radix/CVA no padrão shadcn, React Router, React Query, RHF + Zod, Framer Motion, Recharts, Sonner). No backend:

- **Fastify**: rápido, com plugins encapsulados (é isso que deixa proteger todo o `/admin` com um hook) e `app.inject` para testar sem subir servidor.
- **Drizzle** em vez de Prisma: SQL tipado, migrations em SQL puro e versionado (`apps/api/drizzle`), sem binário de engine.
- **Sessão em cookie `httpOnly`** em vez de `localStorage`: o login grava o JWT num cookie que o JavaScript da página não consegue ler, então um script malicioso (XSS) não rouba a sessão. Funciona sem configurar CORS porque, no deploy, a API serve o front e os dois ficam no mesmo domínio.

**Front**

- Progresso do quiz no `sessionStorage`: F5 não perde as respostas; fechar a aba zera.
- Ao escolher uma alternativa, o quiz avança sozinho (menos toques no celular). O botão "Próxima" aparece quando a pessoa volta para revisar.
- Filtros, página e lead aberto ficam na URL do admin (`?band=RETA_FINAL&lead=...`): F5 e "voltar" funcionam e dá para mandar o link para um colega.
- A área admin é carregada sob demanda (`React.lazy`): quem faz o quiz no celular não baixa o Recharts.
- Estados de carregamento (skeleton), erro com "tentar de novo", lista vazia com "limpar filtros", botões com loading e erros do servidor caindo no campo certo do formulário.

## O que eu faria com mais tempo

- **Refresh token** com sessão curta (ex.: 15 min) e renovação automática, e uma lista de sessões revogadas para derrubar um login na hora.
- **CRUD das perguntas no admin.** Hoje o conteúdo está no banco e o front não precisa de redeploy, mas a edição é pelo seed/SQL. O próximo passo seria uma tela para o marketing, com versionamento do quiz.
- **Rate limit com Redis**: o atual é em memória e vale por instância. Com várias réplicas, o limite precisa ser compartilhado.
- **Consentimento LGPD** explícito no formulário (checkbox + texto da política) e registro da data do aceite.
- **Rastreamento de origem** (`utm_source`, `utm_campaign`) salvo no lead, para o marketing saber qual canal converte.
- Testes E2E automatizados no CI (o fluxo foi testado com Playwright, mas o script não está no repositório) e GitHub Actions rodando testes + typecheck.
- Busca sem acento (`unaccent`) e índice trigram se a base crescer.

## Deploy

**No ar:** https://quizapi-production-e8193a29.up.railway.app (admin em `/admin`, com as credenciais acima).

O projeto sobe como **um único serviço** + Postgres no Railway: em produção, a própria API serve o front compilado (`apps/web/dist`). Front e API ficam na mesma origem, então não há CORS para configurar.

Configuração do serviço no Railway:

| Configuração | Valor |
| --- | --- |
| Build command | `npm run build` |
| Start command | `npm start` (aplica a migration, roda o seed, o seed de demonstração se `SEED_DEMO=true`, e sobe o servidor) |
| Healthcheck path | `/api/health` |

| Variável | Valor |
| --- | --- |
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (referência ao banco do projeto) |
| `JWT_SECRET` | `${{secret(64)}}` (o Railway gera um valor aleatório) |
| `WEB_DIST_DIR` | `apps/web/dist` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | opcional: troca o usuário do admin criado pelo seed |
| `SEED_DEMO` | opcional: `true` recria os leads fictícios (`@exemplo.com.br`) a cada deploy, para demonstração |

Depois, *Settings → Networking → Generate Domain* cria o endereço público. Cada push na `main` gera um deploy novo.

Front e API precisam ficar no **mesmo domínio** (como neste deploy), porque a sessão do admin usa um cookie `SameSite=Strict`. Para separar em domínios diferentes, seria preciso trocar para `SameSite=None` e liberar CORS com credenciais.
