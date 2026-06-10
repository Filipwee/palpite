-- Migration 005 — Banco de perguntas + sorteio automático + anti-cheat da resposta
-- Autor: Sergio (modelagem) + Nina (column-level GRANT) + Lucas (SQL) | PIVOT PB-003 | ADR-003
--
-- NÃO APLICADA AUTOMATICAMENTE. Filipe aplica no SQL Editor do Supabase
-- (projeto jsctsvvtwylxbzzfrrin), como nas migrations 001-004. Idempotente
-- (IF NOT EXISTS / drop-create de policy) — pode rodar mais de uma vez sem dano.
--
-- ===========================================================================
-- PIVOT (decisão do Filipe): as perguntas deixam de ser DIGITADAS pelo host.
-- Passam a ser SORTEADAS de um banco embutido (tabela `questions`). O host só
-- aperta "Iniciar rodada" e o servidor sorteia uma pergunta ainda não usada na
-- sala.
--
-- CORREÇÃO DE SEGURANÇA OBRIGATÓRIA (Sergio + Nina — ADR-003 / TM-002):
-- Com a pergunta automática, a resposta numérica passa a ser SEGREDO de jogo.
-- Hoje `rounds.correct_answer` tem SELECT público (anon/authenticated) e o
-- snapshot é lido por REST/DevTools — um jogador leria a resposta ANTES de
-- palpitar = cheat. Solução: COLUMN-LEVEL GRANT no Postgres. Revogamos o SELECT
-- da COLUNA `correct_answer` (em rounds) e `answer` (em questions) para anon e
-- authenticated. Só `service_role` (Server Actions) lê essas colunas; o
-- get-room-state revela a resposta apenas quando a rodada está 'closed'.
--
-- Por que GRANT de coluna e não policy RLS: RLS não tem granularidade de coluna
-- (uma policy de SELECT libera a linha inteira). O privilégio de SELECT por
-- coluna é a ferramenta nativa do Postgres para esconder UMA coluna mantendo as
-- demais legíveis. Realtime de `rounds` segue funcionando: o evento de
-- INSERT/UPDATE continua sendo entregue (a publication não muda); o cliente
-- simplesmente não recebe o valor da coluna sem privilégio. As telas nunca
-- dependeram de ler correct_answer via Realtime/REST enquanto open.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. Tabela `questions` — banco de perguntas sorteáveis
-- ---------------------------------------------------------------------------
create table if not exists public.questions (
  id         uuid primary key default gen_random_uuid(),
  prompt     text    not null,                 -- enunciado pt-BR
  answer     numeric not null,                 -- resposta numérica correta (SEGREDO até reveal)
  unit       text,                             -- unidade opcional (ex.: "milhões", "km", "anos")
  created_at timestamptz not null default now()
);

comment on table  public.questions        is 'Banco de perguntas sorteáveis (PIVOT PB-003). Sorteio sem repetição por sala.';
comment on column public.questions.answer is 'Resposta numérica. SEGREDO: SELECT da coluna revogado para anon/authenticated (ADR-003). Só service_role lê.';
comment on column public.questions.unit   is 'Unidade de medida opcional exibida com o enunciado (milhões, km, anos, m...).';

-- ---------------------------------------------------------------------------
-- 2. `rounds` ganha referência à pergunta sorteada (mantém snapshot de histórico)
-- ---------------------------------------------------------------------------
-- question_id: de qual pergunta do banco esta rodada saiu (NOT IN para evitar
-- repetição na mesma sala). NULL aceita rodadas legadas (digitadas).
-- question + correct_answer continuam como SNAPSHOT no round (histórico imutável:
-- se a pergunta do banco mudar/for removida, a rodada antiga preserva o que valeu).
alter table public.rounds
  add column if not exists question_id uuid references public.questions(id);

comment on column public.rounds.question_id is
  'Pergunta sorteada do banco (PB-003). NULL = rodada legada digitada. Snapshot question/correct_answer permanece para histórico.';

create index if not exists idx_rounds_room_question
  on public.rounds (room_id, question_id);

-- ---------------------------------------------------------------------------
-- 3. RLS de `questions` — SELECT público do enunciado, MAS resposta revogada
-- ---------------------------------------------------------------------------
alter table public.questions enable row level security;

drop policy if exists "questions_select_public" on public.questions;
create policy "questions_select_public"
  on public.questions
  for select
  to anon, authenticated
  using (true);
-- Mutação ausente de propósito (deny-by-default) — banco semeado por migration/service_role.

-- ---------------------------------------------------------------------------
-- 4. COLUMN-LEVEL GRANT — esconde a resposta de anon/authenticated (ADR-003 / TM-002)
-- ---------------------------------------------------------------------------
-- Revoga SELECT TOTAL e reconcede coluna-a-coluna, OMITINDO a coluna de resposta.
-- Assim, mesmo com a policy de SELECT permissiva, anon/authenticated não enxergam
-- `answer` (questions) nem `correct_answer` (rounds). service_role não é afetado
-- (bypassa GRANT por ser superuser-like no Supabase).

-- questions.answer: revogar e reconceder só as colunas visíveis.
revoke select on public.questions from anon, authenticated;
grant  select (id, prompt, unit, created_at) on public.questions to anon, authenticated;

-- rounds.correct_answer: revogar e reconceder todas EXCETO correct_answer.
revoke select on public.rounds from anon, authenticated;
grant  select (id, room_id, question, status, created_at, question_id, duration_seconds, ends_at)
  on public.rounds to anon, authenticated;

-- NOTA Realtime: a publication supabase_realtime (migration 003) não muda. Eventos
-- de rounds continuam sendo emitidos; o cliente apenas não recebe a coluna sem
-- privilégio de SELECT. Verificado no smoke E2E: timer/pergunta/contador seguem.

-- ---------------------------------------------------------------------------
-- 5. SEED PROVISÓRIO — ~10 perguntas pt-BR de conhecimento geral
-- ---------------------------------------------------------------------------
-- ⚠️ SEED PROVISÓRIO — SUBSTITUIR. Conteúdo final virá do Filipe. Respostas
--    numéricas estáveis (não mudam mês a mês). Valores arredondados de propósito.
--    Para trocar o banco: TRUNCATE public.questions; e inserir o conjunto final.
insert into public.questions (prompt, answer, unit) values
  ('Qual a população aproximada do Brasil?', 203, 'milhões de habitantes'),
  ('Qual a população aproximada do Japão?', 124, 'milhões de habitantes'),
  ('Qual a distância aproximada entre a Terra e a Lua?', 384400, 'km'),
  ('Em que ano o homem pisou na Lua pela primeira vez?', 1969, 'ano'),
  ('Qual a altura do Monte Everest?', 8849, 'metros'),
  ('Quantos ossos tem o corpo humano adulto?', 206, 'ossos'),
  ('Qual o comprimento aproximado do Rio Amazonas?', 6400, 'km'),
  ('Em que ano foi proclamada a Independência do Brasil?', 1822, 'ano'),
  ('Quantos países fazem fronteira com o Brasil?', 10, 'países'),
  ('Qual a velocidade da luz no vácuo?', 299792, 'km por segundo'),
  ('Quantos elementos químicos há na tabela periódica?', 118, 'elementos')
on conflict do nothing;
-- ⚠️ FIM DO SEED PROVISÓRIO.
