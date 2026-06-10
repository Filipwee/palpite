# ADR-006: Gatilho de fim de jogo no fechamento da rodada (settleRound)
Data: 2026-06-09
Status: aceito
Autor: Sergio (architect)
Contexto da TASK: TASK-001 — feature "número de rodadas + tela de campeão" (PB-005)

## Contexto
O jogo passa a ter um número-alvo de rodadas (`rooms.total_rounds` ∈ {3,5,10}).
Quando o nº de rodadas APURADAS atinge o alvo, a sala deve ir para `finished` e
disparar a tela de campeão em todos os clients via Realtime. Precisamos decidir
ONDE marcar `finished` de forma consistente com a arquitetura de fechamento já
existente (ADR-005: `settleRound` é o caminho único e atômico de apuração,
reusado por close-round, auto-close e early-close).

## Forças em jogo
- Há **três** disparadores de fechamento (host, timer aos 0s, early-close M1) —
  o gatilho de finished não pode depender de qual deles fechou.
- O fechamento já é **atômico e idempotente** (UPDATE WHERE status='open'); só a
  chamada vencedora apura. Aproveitar isso evita marcar finished duas vezes.
- Realtime: `rooms` já está publicado (migration 003); um UPDATE de `rooms.status`
  propaga sozinho. Não queremos uma 2ª fonte de eventos (mantém ADR-001).
- Esgotamento do banco é um caminho DIFERENTE (não há fechamento de rodada — há
  ausência de próxima pergunta no start-round).

## Decisão
Dois pontos de transição para `finished`, ambos reusando estado existente:

1. **Alvo atingido → em `settleRound`** (lib/round-settlement). Logo após o
   fechamento atômico vencer a corrida (e só então), conta `rounds` com
   status='closed' da sala (inclui a que acabou de fechar) e, via `isGameFinished`
   (pura, lib/game-config), decide o próximo status: `finished` se atingiu o alvo,
   senão `reveal` (comportamento anterior). Como só a chamada vencedora chega aqui,
   a transição ocorre uma única vez — idempotência herdada do ADR-005.

2. **Banco esgotado → em `start-round`**. Quando o sorteio não encontra pergunta
   nova (pool vazio), em vez de retornar o aviso seco, marca `rooms.status =
   'finished'` (idempotente por `eq id`) e retorna `gameFinished`. O UPDATE
   propaga via Realtime e leva todos à tela de campeão. start-round também blinda
   o caso de "iniciar rodada num jogo já encerrado" (status finished ou contagem
   já no alvo).

## Consequências
### Positivas
- Um único lugar canônico (settleRound) decide o fim por alvo, qualquer que seja
  o disparador. Sem duplicar lógica nos 3 caminhos de fechamento.
- Reusa o estado `finished` que já existia no CHECK de rooms (migration 001) — sem
  novo valor de status, sem nova migration de enum.
- Esgotamento vira fim gracioso (mesma tela), não erro.

### Negativas / Trade-offs aceitos
- settleRound ganha 2 queries extras (ler total_rounds + contar closed) por
  fechamento. Custo desprezível no MVP; aceito.
- A contagem de closed é por COUNT a cada fechamento (não um contador
  desnormalizado). Simples e correto; revisitar só se virar gargalo.

### Mitigações
- `isGameFinished` usa `>=` (não `===`) por robustez a corridas de contagem.

## Restrições arquiteturais resultantes
- Toda transição para `finished` por alvo passa por `settleRound` — não marcar
  finished espalhado nas actions.
- `rooms.total_rounds` é configuração PÚBLICA (sem column-grant; migration 008
  confirma que rooms nunca teve grant de coluna — só rounds/questions tiveram).

## Impacto nos agentes
- **Lucas**: gatilho em settleRound (após o room->status) + esgotamento em
  start-round; create-room grava total_rounds; get-room-state expõe
  totalRounds/roundsPlayed/isFinished.
- **Renata**: tela de campeão (GameOver) reage a isFinished; progresso "Rodada N
  de M"; seletor 3/5/10 na Home.
- **Sofia**: testar isGameFinished e computeFinalStandings (puras); a idempotência
  de finished é coberta pela mesma garantia atômica do ADR-005.
- **Nina**: sem nova superfície sensível — total_rounds é público, não há PII nova.

## Revisão futura
Se a contagem de closed por COUNT pesar (salas muito longas), desnormalizar um
`rooms.rounds_played`. Não necessário em {3,5,10}.
