-- Migration 001 — Schema inicial do Jogo do Palpite
-- Autor: Sergio (modelagem) + Lucas (SQL) | TASK-003
--
-- Decisões de modelagem (travadas pelo Filipe — ver current-plan.md D1-D4):
--   D1: identidade anônima por cookie httpOnly + UUID próprio (não signInAnonymously).
--       host_id / client_id são `text` (não FK para auth.users) — sem login.
--   D2: rooms.status (lobby|question|reveal|finished) = fase da sala;
--       rounds.status (open|closed)                  = estado da rodada atual.
--   D3: leitura de `guesses` só quando o round está 'closed' — imposto via RLS (migration 002).
--   D4: pontuação estilo "Preço Certo" — calculada na Server Action ao fechar a rodada;
--       o schema apenas guarda `players.score` (int) e `guesses.value` (numeric).
--
-- Convenções (project-profile.md):
--   - PKs uuid via gen_random_uuid()  (extensão pgcrypto, nativa no Supabase)
--   - timestamps timestamptz com default now()
--   - FKs com ON DELETE CASCADE (apagar a sala limpa toda a árvore)

-- ---------------------------------------------------------------------------
-- rooms — uma partida/sessão de jogo, identificada por um código curto
-- ---------------------------------------------------------------------------
create table public.rooms (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique,                     -- 6 chars, alfabeto A-HJ-NP-Z2-9 (sem ambíguos) — validado na Server Action
  host_id    text not null,                            -- D1: UUID do host vindo do cookie httpOnly
  status     text not null default 'lobby'
             check (status in ('lobby', 'question', 'reveal', 'finished')),  -- D2: fase da sala
  created_at timestamptz not null default now()
);

comment on table  public.rooms          is 'Sala/partida do jogo. Código curto único para entrada sem login.';
comment on column public.rooms.code      is '6 chars maiúsculos sem ambíguos (A-HJ-NP-Z2-9). Unicidade garante 1 sala por código.';
comment on column public.rooms.host_id   is 'Identidade anônima do host (UUID do cookie httpOnly). Não é segredo de auth.';
comment on column public.rooms.status    is 'Fase da sala: lobby -> question -> reveal -> finished (D2).';

-- ---------------------------------------------------------------------------
-- players — participantes de uma sala
-- ---------------------------------------------------------------------------
create table public.players (
  id        uuid primary key default gen_random_uuid(),
  room_id   uuid not null references public.rooms(id) on delete cascade,
  name      text not null,                             -- nome de exibição (input livre; sem PII sensível — ver TM-001)
  client_id text not null,                             -- D1: UUID do jogador vindo do cookie httpOnly
  score     int  not null default 0,                   -- D4: acumulado entre rodadas; escrito só por Server Action (service role)
  joined_at timestamptz not null default now(),
  unique (room_id, client_id)                          -- 1 jogador (por cookie) por sala
);

comment on table  public.players           is 'Jogador dentro de uma sala. Identidade por client_id (cookie).';
comment on column public.players.client_id is 'Identidade anônima do jogador (cookie httpOnly). unique(room_id, client_id) impede duplicar o mesmo jogador na sala.';
comment on column public.players.score     is 'Pontuação acumulada (D4). Atualizado APENAS por Server Action com service_role.';

-- ---------------------------------------------------------------------------
-- rounds — uma rodada de pergunta dentro de uma sala
-- ---------------------------------------------------------------------------
create table public.rounds (
  id             uuid primary key default gen_random_uuid(),
  room_id        uuid not null references public.rooms(id) on delete cascade,
  question       text not null,
  correct_answer numeric not null,                     -- resposta numérica (D4: base da regra "Preço Certo")
  status         text not null default 'open'
                 check (status in ('open', 'closed')), -- D2/D3: open = recebendo palpites; closed = revelado
  created_at     timestamptz not null default now()
);

comment on table  public.rounds                is 'Rodada de pergunta. status governa o anti-cheat de guesses (D3).';
comment on column public.rounds.correct_answer is 'Resposta numérica correta. Não é segredo de RLS (rounds tem SELECT público) — o sigilo do MVP é sobre os GUESSES, não a resposta.';
comment on column public.rounds.status         is 'open: aceita palpites e esconde guesses alheios; closed: revela guesses e dispara cálculo de pontuação (D3/D4).';

-- ---------------------------------------------------------------------------
-- guesses — palpite de um jogador em uma rodada
-- ---------------------------------------------------------------------------
create table public.guesses (
  id           uuid primary key default gen_random_uuid(),
  round_id     uuid not null references public.rounds(id) on delete cascade,
  player_id    uuid not null references public.players(id) on delete cascade,
  value        numeric not null,                        -- palpite numérico
  submitted_at timestamptz not null default now(),      -- D4: desempate por menor submitted_at
  unique (round_id, player_id)                          -- 1 palpite por jogador por rodada (upsert sobrescreve enquanto open)
);

comment on table  public.guesses              is 'Palpite numérico de um jogador numa rodada. Leitura bloqueada por RLS enquanto o round está open (D3, anti-cheat).';
comment on column public.guesses.submitted_at is 'Usado como critério de desempate na pontuação (menor submitted_at vence empate exato — D4).';

-- ---------------------------------------------------------------------------
-- Índices úteis (além dos criados implicitamente por PK e UNIQUE)
-- ---------------------------------------------------------------------------
-- rooms.code já tem índice único implícito; reforço explícito para lookup por código na entrada.
create index idx_players_room_id  on public.players (room_id);   -- listar jogadores da sala
create index idx_rounds_room_id   on public.rounds  (room_id);   -- rodadas de uma sala
create index idx_guesses_round_id on public.guesses (round_id);  -- palpites de uma rodada (contador + cálculo)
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
-- Migration 003 — Habilita Realtime (postgres_changes) nas tabelas do jogo
-- Autor: Sergio (ADR-001) + Lucas (SQL) | TASK-003
-- Referência: ADR-001 (Supabase Realtime sobre WebSocket cru).
--
-- ===========================================================================
-- O que isto faz
-- ===========================================================================
-- Adiciona as tabelas à publication `supabase_realtime`. Só tabelas nessa
-- publication emitem eventos de INSERT/UPDATE/DELETE para os canais Realtime
-- que o browser assina (canal `room:<room_id>`, ver ADR-001).
--
-- Tabelas no Realtime:
--   - rooms   : mudança de fase da sala (lobby -> question -> reveal -> finished)
--   - rounds  : abertura de pergunta e encerramento de rodada (open -> closed)
--   - guesses : chegada de palpites (para o contador "X de Y enviaram" e o reveal)
--   (players NÃO entra: a lista/ranking atualiza via router.refresh disparado
--    pelos eventos de rooms/rounds; evita ruído de eventos de score.)
--
-- ===========================================================================
-- IMPLICAÇÃO CRÍTICA — Realtime respeita RLS de SELECT (ver migration 002 / D3)
-- ===========================================================================
-- `guesses` está na publication, MAS o cliente só RECEBE o payload de um guess
-- quando a RLS de SELECT permite — ou seja, quando o round está 'closed'.
-- Enquanto 'open', o evento de INSERT de um guess alheio NÃO é entregue ao
-- browser (Supabase filtra pela policy). O anti-cheat continua íntegro mesmo
-- com a tabela publicada: o jogador percebe "alguém enviou" pela mudança de
-- estado/contador derivado no servidor, não pelo conteúdo do palpite.
--
-- Consequência prática para o contador "X de Y enviaram": ele NÃO deve depender
-- de o client ler linhas de `guesses` enquanto open (RLS bloqueia). O contador
-- vem de uma query agregada feita server-side (Server Action / Server Component
-- com service role ou função), nunca da leitura direta dos palpites pelo client.
-- ===========================================================================

alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.rounds;
alter publication supabase_realtime add table public.guesses;
