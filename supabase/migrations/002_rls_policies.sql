-- Migration 002 — Row Level Security (RLS) e policies
-- Autor: Nina (modelo de ameaça) + Lucas (SQL) | TASK-003
-- Referência: TM-001 (identidade-cookie-e-rls), decisões D1/D3.
--
-- ===========================================================================
-- MODELO DE SEGURANÇA (ler antes de mexer)
-- ===========================================================================
-- 1. service_role BYPASSA RLS por design no Supabase/Postgres.
--    Portanto TODA mutação (INSERT/UPDATE/DELETE) acontece via Server Action
--    usando SUPABASE_SERVICE_ROLE_KEY (lib/supabase/server.ts -> createServiceClient).
--    Essas policies NÃO precisam — e deliberadamente NÃO devem — liberar escrita
--    para os roles `anon`/`authenticated`. O client nunca escreve direto no banco.
--
-- 2. Os roles do PostgREST que o BROWSER usa são `anon` (chave anon pública) e
--    `authenticated`. Para eles concedemos APENAS leitura, e mesmo assim
--    restrita conforme o anti-cheat (D3).
--
-- 3. ANTI-CHEAT ESTRUTURAL (D3 / TM-001 risco Alto):
--    `guesses` só pode ser lido quando o round referenciado está 'closed'.
--    Enquanto 'open', ninguém (nem via PostgREST, nem via Realtime, que respeita
--    RLS de SELECT) consegue ler o palpite alheio. Isso é o coração do jogo.
--
-- Como não criamos NENHUMA policy de INSERT/UPDATE/DELETE para anon/authenticated,
-- e o RLS está habilitado, essas operações ficam negadas por padrão para esses
-- roles (deny-by-default). Só o service_role passa.
-- ===========================================================================

-- Habilita RLS nas 4 tabelas (sem isto, RLS não vigora) -----------------------
alter table public.rooms   enable row level security;
alter table public.players enable row level security;
alter table public.rounds  enable row level security;
alter table public.guesses enable row level security;

-- ---------------------------------------------------------------------------
-- rooms — SELECT público (mostrar sala/ranking sem login)
-- ---------------------------------------------------------------------------
create policy "rooms_select_public"
  on public.rooms
  for select
  to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- players — SELECT público (lista de participantes + ranking)
-- ---------------------------------------------------------------------------
create policy "players_select_public"
  on public.players
  for select
  to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- rounds — SELECT público (pergunta + status visíveis a todos)
-- ---------------------------------------------------------------------------
create policy "rounds_select_public"
  on public.rounds
  for select
  to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- guesses — SELECT condicionado ao round 'closed' (ANTI-CHEAT, D3)
-- ---------------------------------------------------------------------------
-- Só revela o palpite quando o round correspondente já foi encerrado.
-- Enquanto 'open', o EXISTS falha -> linha invisível para anon/authenticated
-- tanto no PostgREST quanto no Realtime (postgres_changes respeita SELECT).
create policy "guesses_select_only_when_round_closed"
  on public.guesses
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.rounds r
      where r.id = guesses.round_id
        and r.status = 'closed'
    )
  );

-- ---------------------------------------------------------------------------
-- Mutações (INSERT/UPDATE/DELETE) para anon/authenticated: AUSENTES de propósito.
-- Sem policy + RLS habilitado = negado. Toda escrita passa pelo service_role
-- na Server Action (que bypassa RLS). NÃO adicionar policy de escrita aqui sem
-- revisar o TM-001 com a Nina — abriria spoofing/tampering (riscos Médio/Alto).
-- ---------------------------------------------------------------------------
