# ADR-004: Contador "X de Y enviaram" em tempo real sob RLS anti-cheat
Data: 2026-06-09
Status: aceito
Autor: Sergio (architect)
Contexto da TASK: TASK-008 (Etapa 6 — Realtime)
Relaciona-se a: ADR-001 (Supabase Realtime), ADR-003 (anti-cheat da resposta), migration 002 (D3)

## Contexto

A RLS (D3 / migration 002) bloqueia o SELECT de `guesses` enquanto a rodada
está `open` — anti-cheat: nenhum cliente lê palpites alheios antes do reveal. O
Supabase Realtime **respeita a RLS de SELECT**, então o cliente **não recebe**
eventos de INSERT de `guesses` durante `open`. Consequência: o contador do host
"X de Y enviaram" não atualizaria em tempo real — não há evento entregue quando
um palpite chega numa rodada aberta. Decisão necessária agora porque a Etapa 6
(Realtime) substitui o refresh manual.

## Alternativas consideradas

### A — Coluna desnormalizada `rounds.guess_count` (ESCOLHIDA)
`submit-guess` incrementa `guess_count` no mesmo write service-role do upsert.
`rounds` já está na publication (003) e o evento de UPDATE É entregue. A mudança
da coluna dispara `postgres_changes` → `router.refresh()` → host re-busca
`get-room-state`.
- **Prós**: reusa o canal existente; Postgres segue fonte única; o agregado nunca expõe palpite; uma migration pequena.
- **Contras**: desnormalização (contador derivável de `count(guesses)`); precisa reaplicar o GRANT de coluna incluindo `guess_count`.
- **Custo de reverter**: baixo.

### B — Supabase broadcast a partir da Server Action
A action publica um evento de broadcast no canal ao receber palpite.
- **Contras**: cria SEGUNDA fonte de eventos fora do Postgres — contradiz ADR-001 (Postgres é fonte única de verdade); entrega/ordenação viram responsabilidade manual; divergência banco↔canal.
- **Descartada porque**: reintroduz exatamente o acoplamento que o ADR-001 evitou.

## Decisão

Alternativa A. `rounds.guess_count int not null default 0`, incrementado por
`submit-guess`. O GRANT de coluna (005) é reaplicado em 006 incluindo
`guess_count` (não é segredo — é agregado); `correct_answer` segue oculta.

## Consequências

**Positivas**: contador realtime sem expor palpites; canal único; sem vendor novo.
**Trade-off**: contador desnormalizado — fonte de verdade do número passa a ser a
coluna, não `count(guesses)`. Mitigação: o incremento é no mesmo write do upsert;
em reenvio (upsert de palpite já existente) o contador NÃO incrementa (ver abaixo).

### Regra de incremento (Lucas implementa)
- 1º palpite do jogador na rodada → `guess_count += 1`.
- Reenvio (já existe palpite do mesmo `(round_id, player_id)`) → NÃO incrementa.
  Implementado checando existência do palpite antes do upsert; só incrementa no
  caminho de inserção nova. Mantém "X de Y" = nº de jogadores distintos que enviaram.

## Restrições arquiteturais resultantes
- `guess_count` é o número exibido; `get-room-state` lê a coluna em `open` (continua podendo contar `guesses` em `closed`, onde RLS libera).
- Nenhuma coluna de palpite trafega ao client em `open`.

## Revisão futura
Se surgir necessidade de mostrar QUEM enviou (não só quantos) em tempo real,
revisitar — exigiria expor identidade de envio sem valor, fora do escopo atual.
