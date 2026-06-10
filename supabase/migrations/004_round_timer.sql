-- Migration 004 — Timer de rodada autoritativo no servidor
-- Autor: Sergio (modelagem) + Lucas (SQL) | TASK-001 (Etapa 5a) | ADR-002
--
-- NÃO APLICADA AUTOMATICAMENTE. Filipe aplica no SQL Editor do Supabase
-- (projeto jsctsvvtwylxbzzfrrin), como nas migrations 001-003.
--
-- Requisitos PB-002 (D6/D7):
--   D7: o SERVIDOR é a fonte da hora. Cada rodada guarda o instante absoluto de
--       término (`ends_at`); todos os clientes derivam o mesmo tempo restante
--       (ends_at - agora), inclusive quem entra atrasado.
--   D6: aos 0s a rodada fecha automaticamente (disparo do cliente + idempotência
--       atômica em close-round — ver ADR-002 §5/§6).
--
-- Decisões (ADR-002 §1):
--   - `ends_at` é o instante ABSOLUTO de término (não derivado no cliente) —
--     evita confiar no relógio do browser.
--   - `duration_seconds` (default 30) documenta a duração e habilita duração
--     configurável no futuro SEM nova migration.
--   - Ambas nullable/com default seguro: rodadas pré-existentes ficam sem timer
--     (ends_at NULL = "sem prazo" = comportamento legado de fechamento só manual).

alter table public.rounds
  add column if not exists duration_seconds int not null default 30
    check (duration_seconds > 0 and duration_seconds <= 600),
  add column if not exists ends_at timestamptz;

comment on column public.rounds.duration_seconds is
  'Duração da rodada em segundos (ADR-002). Default 30 no MVP; explícito para evoluir sem migration.';
comment on column public.rounds.ends_at is
  'Instante absoluto de término (now() + duration na abertura). Fonte de verdade do prazo (D7). NULL = sem timer (legado).';

-- Índice opcional: acelera varreduras futuras de rodadas expiradas (ex.: job/autoclose na Etapa 6).
-- Barato; ajuda quando `autoCloseRound` (Etapa 6) procurar rounds open com ends_at passado.
create index if not exists idx_rounds_open_ends_at
  on public.rounds (ends_at)
  where status = 'open';

-- NOTA: nenhuma mudança de RLS necessária. ends_at/duration_seconds são lidos
-- via service client (get-room-state) ou expostos ao cliente já filtrados.
-- O anti-cheat de tempo é imposto na Server Action submit-guess (ADR-002 §4),
-- não na RLS.
