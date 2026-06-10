-- Migration 006 — Contador de palpites em `rounds` para o Realtime do host
-- Autor: Sergio (decisão — ADR-004) + Lucas (SQL) | TASK-008 (Etapa 6 — Realtime)
-- Referência: ADR-001 (Supabase Realtime) + ADR-004 (contador via coluna em rounds).
--
-- NÃO APLICADA AUTOMATICAMENTE. Filipe aplica no SQL Editor do Supabase
-- (projeto jsctsvvtwylxbzzfrrin), como nas migrations 001-005. Idempotente
-- (IF NOT EXISTS) — pode rodar mais de uma vez sem dano.
--
-- ===========================================================================
-- PROBLEMA (a NUANCE do Realtime)
-- ===========================================================================
-- A RLS (migration 002 / D3) BLOQUEIA o SELECT de `guesses` enquanto a rodada
-- está 'open' (anti-cheat). O Supabase Realtime RESPEITA a RLS de SELECT, logo
-- os clientes NÃO recebem eventos de INSERT de `guesses` durante 'open'.
-- Consequência: o contador do host "X de Y enviaram" NÃO atualizaria em tempo
-- real — não há evento entregue quando um palpite chega numa rodada aberta.
--
-- ===========================================================================
-- DECISÃO (ADR-004) — contador desnormalizado em `rounds`
-- ===========================================================================
-- Adicionamos `rounds.guess_count` (int). O `submit-guess` incrementa essa
-- coluna no MESMO write service-role do upsert do palpite. Como `rounds` JÁ
-- está na publication supabase_realtime (migration 003) e o evento de UPDATE de
-- `rounds` É entregue aos clientes, a mudança de `guess_count` dispara o
-- postgres_changes → router.refresh() → o host re-busca get-room-state e vê o
-- novo contador.
--
-- POR QUE NÃO VAZA PALPITE: `guess_count` é só um AGREGADO (quantos enviaram),
-- nunca o valor de nenhum palpite. A coluna `correct_answer` continua oculta
-- pelo GRANT de coluna (migration 005) — este GRANT precisa ser reaplicado para
-- INCLUIR a nova coluna na lista de colunas visíveis (senão revoga junto).
--
-- Alternativa rejeitada: Supabase broadcast a partir da Server Action. Criaria
-- uma SEGUNDA fonte de eventos fora do Postgres (contradiz ADR-001: Postgres é
-- fonte única de verdade) e exige garantir entrega/ordenação manualmente. A
-- coluna desnormalizada mantém o banco como única fonte e reusa o canal que já
-- existe.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. Coluna contador
-- ---------------------------------------------------------------------------
alter table public.rounds
  add column if not exists guess_count int not null default 0
    check (guess_count >= 0);

comment on column public.rounds.guess_count is
  'Quantos jogadores já enviaram palpite nesta rodada (ADR-004). Desnormalizado para o Realtime: incrementado por submit-guess no mesmo write; o evento de UPDATE de rounds entrega o novo contador ao host sem expor palpites (guesses fica bloqueado por RLS enquanto open).';

-- ---------------------------------------------------------------------------
-- 2. REAPLICAR o GRANT de coluna de `rounds` incluindo guess_count
-- ---------------------------------------------------------------------------
-- A migration 005 reconcedeu SELECT coluna-a-coluna OMITINDO correct_answer.
-- guess_count é NOVA e NÃO é segredo (é agregado) — precisa ser legível por
-- anon/authenticated. Reaplicamos o grant adicionando guess_count à lista.
-- correct_answer segue FORA da lista (continua oculta — ADR-003).
revoke select on public.rounds from anon, authenticated;
grant  select (id, room_id, question, status, created_at, question_id, duration_seconds, ends_at, guess_count)
  on public.rounds to anon, authenticated;

-- NOTA Realtime: a publication não muda para rounds (já publicado na 003). O
-- evento de UPDATE de rounds já é entregue; agora carrega guess_count atualizado.

-- ---------------------------------------------------------------------------
-- 3. Adicionar `players` à publication Realtime
-- ---------------------------------------------------------------------------
-- A migration 003 deixou players FORA do Realtime, sob a premissa de que o
-- refresh seria disparado por eventos de rooms/rounds. Mas a entrada de um
-- jogador (join-room) escreve SÓ em `players` — não toca rooms/rounds. Sem
-- players no Realtime, o lobby do host e o denominador "de Y" não atualizariam
-- quando alguém entra. `players` não tem coluna-segredo (RLS de SELECT é pública
-- — migration 002), então publicá-la é seguro. Idempotente: só adiciona se ainda
-- não estiver na publication.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'players'
  ) then
    alter publication supabase_realtime add table public.players;
  end if;
end $$;
