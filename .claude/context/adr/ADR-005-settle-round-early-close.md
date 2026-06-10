# ADR-005: Extração de `settleRound` + encerramento antecipado (early close)
Data: 2026-06-09
Status: aceito
Autor: Sergio (architect)
Contexto da TASK: TASK-001 (M1 — early close quando todos palpitaram)

## Contexto
A lógica de apuração+fechamento de rodada vivia inteiramente em `close-round.ts`
(host clica "Encerrar agora" ou auto-close do Timer aos 0s). M1 adiciona um
TERCEIRO gatilho de fechamento: quando o último jogador palpita, a rodada deve
fechar imediatamente, de forma autoritativa no servidor (submit-guess). Sem
extrair, a apuração seria duplicada entre `close-round` e `submit-guess` —
divergência garantida no futuro.

## Forças em jogo
- Três caminhos de fechamento (host manual, auto-close por tempo, early close por
  contagem) devem produzir EXATAMENTE a mesma apuração e ser idempotentes entre si.
- Concorrência real: auto-close do host e early-close de submit-guess podem
  disparar na mesma janela. Não pode haver double-scoring.
- Restrição de plataforma: arquivos `'use server'` só exportam funções async —
  um helper compartilhado importado por várias actions precisa morar em `lib/`
  (sem `'use server'`).

## Decisão
Extrair a apuração+fechamento para `lib/round-settlement.settleRound(roomId, roundId)`
— função SERVER-ONLY (usa service client), porém NÃO uma Server Action. É reusada
por `closeRound` (host) e `submitGuess` (early close). O gate host-only PERMANECE
em `closeRound` (settleRound em si não verifica host, pois no early-close quem
dispara é um jogador legítimo).

Em `submitGuess`, após incrementar `guess_count` num envio novo, conta os
jogadores da sala (`count exact head`) e, se `allPlayersGuessed(guessCount,
playerCount)` (função pura em `lib/scoring`), chama `settleRound`.

## Consequências

### Positivas
- Uma única fonte de verdade da apuração; três gatilhos convergem.
- Early close é autoritativo no servidor (não confia no client).
- O reveal propaga sozinho: o UPDATE de `rounds` (status->closed) já dispara o
  Realtime (ADR-001/ADR-004) para host e jogadores.

### Negativas / Trade-offs aceitos
- `settleRound` lança em falha de I/O (em vez de retornar Result) — escolha para
  manter o helper simples; cada action captura e converte para seu ActionResult.
- A contagem de players no submit é um SELECT a mais por envio novo — custo
  desprezível na escala do jogo.

### Mitigações
- Idempotência ATÔMICA: o fechamento é `UPDATE ... WHERE status='open'` retornando
  linhas afetadas. Só quem afeta 1 linha apura/incrementa; concorrentes viram
  no-op `alreadyClosed:true`. Fecha a corrida sem lock.
- Falha no early-close em submit-guess é logada mas NÃO invalida o palpite (já
  persistido) — o auto-close aos 0s / encerrar manual cobrem o caso degradado.

## Restrições arquiteturais resultantes
- Todo fechamento de rodada passa por `settleRound` — nenhuma action reimplementa
  apuração/UPDATE de status.
- `settleRound` mora em `lib/` e nunca recebe `'use server'`.

## Impacto nos agentes
- **Lucas**: `close-round` e `submit-guess` delegam a `settleRound`; não duplicar.
- **Sofia**: `settleRound` é I/O (smoke E2E cobre); a parte pura testável é
  `allPlayersGuessed` (lib/scoring) — coberta em scoring.test.ts.
- **Otávio**: revisar a janela de corrida (early-close vs auto-close) e o gate
  host-only que ficou em close-round, não em settleRound.

## Revisão futura
Se o early-close virar gargalo de SELECT de contagem, materializar `player_count`
em `rooms` (desnormalizar como já foi feito com `guess_count` no ADR-004).
