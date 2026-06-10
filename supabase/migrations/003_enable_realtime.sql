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
