-- Migration 008 — Número de rodadas por sala + fim de jogo (tela de campeão)
-- Autor: Sergio (decisão — ADR-006) + Lucas (SQL) | Feature "rodadas + campeão" | PB-005
--
-- NÃO APLICADA AUTOMATICAMENTE. Filipe aplica no SQL Editor do Supabase
-- (projeto jsctsvvtwylxbzzfrrin), como nas migrations 001-007. Idempotente
-- (IF NOT EXISTS / drop-add de constraint) — pode rodar mais de uma vez sem dano.
--
-- ===========================================================================
-- FEATURE (decisão do Filipe)
-- ===========================================================================
-- Ao criar a sala, o host escolhe QUANTAS rodadas jogar entre 3 opções: 3, 5 ou
-- 10 (ROUND_OPTIONS em lib/game-config.ts; default 5). O jogo TERMINA quando o
-- nº de rodadas JOGADAS (rounds 'closed' = apuradas) atinge o alvo escolhido →
-- a sala vai para status 'finished' e todos veem a TELA DE CAMPEÃO (ranking
-- final). Se o banco de perguntas esgotar ANTES do alvo, o jogo encerra mesmo
-- assim com a tela de campeão (graciosamente).
--
-- rooms.status já tem 'finished' no CHECK desde a migration 001 — REUSAMOS esse
-- estado para o fim de jogo. Não há novo valor de status.
--
-- ===========================================================================
-- COLUMN-GRANT em rooms: NÃO É NECESSÁRIO
-- ===========================================================================
-- IMPORTANTE (verificado): as migrations 005 e 006 fizeram revoke/grant de
-- COLUNA em `rounds` e `questions` (para esconder correct_answer/answer), mas
-- NUNCA em `rooms`. Logo `rooms` mantém o SELECT PLENO padrão para
-- anon/authenticated — a policy de SELECT pública (migration 002) entrega a linha
-- inteira. Portanto a coluna nova `total_rounds` é AUTOMATICAMENTE legível pelo
-- client; basta `add column`. Não há GRANT a reaplicar (e reaplicar um grant de
-- coluna em rooms seria um ERRO: passaria a esconder colunas sem querer).
--
-- `total_rounds` não é segredo de jogo — é a configuração pública da partida.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. Coluna total_rounds — escolha do host (3, 5 ou 10)
-- ---------------------------------------------------------------------------
-- Default 5 (médio): protege salas legadas (migrations antigas) e o caminho em
-- que a action não envie o valor — todas terminam num alvo sensato.
alter table public.rooms
  add column if not exists total_rounds int not null default 5;

-- CHECK restringindo às 3 opções suportadas. Drop-add torna idempotente e
-- permite ajustar as opções no futuro reescrevendo só esta seção.
-- (Mantemos in (3,5,10) para casar 1:1 com ROUND_OPTIONS; se as opções mudarem,
--  trocar aqui E em lib/game-config.ts juntos.)
alter table public.rooms
  drop constraint if exists rooms_total_rounds_check;
alter table public.rooms
  add  constraint rooms_total_rounds_check
       check (total_rounds in (3, 5, 10));

comment on column public.rooms.total_rounds is
  'Número de rodadas escolhido pelo host ao criar a sala (3|5|10 — ROUND_OPTIONS). O jogo finaliza (status=finished) quando o nº de rounds closed atinge este alvo, OU se o banco de perguntas esgotar antes. Default 5 (médio). PB-005/ADR-006.';

-- NOTA Realtime: `rooms` já está na publication supabase_realtime (migration 003).
-- O UPDATE de rooms.status -> 'finished' (disparado por settleRound ao fechar a
-- ÚLTIMA rodada, ou por start-round no esgotamento) já é entregue aos clientes —
-- leva host e jogadores à tela de campeão sem ação manual. Nenhuma mudança de
-- publication necessária.
