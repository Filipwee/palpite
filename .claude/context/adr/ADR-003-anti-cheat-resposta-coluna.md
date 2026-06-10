# ADR-003: Anti-cheat da resposta via GRANT de coluna (perguntas sorteadas)
Data: 2026-06-09
Status: aceito
Autor: Sergio (architect)
Contexto da TASK: TASK-001 (pivot PB-003)

## Contexto
Com o pivot PB-003 a pergunta passa a ser sorteada de um banco e a resposta
numérica vira **segredo de jogo** (antes o host digitava, então não fazia sentido
proteger). Hoje `rounds.correct_answer` tem SELECT público (anon/authenticated) —
`rounds_select_public` na migration 002. Logo um jogador consegue ler a resposta
via PostgREST/DevTools/Realtime ANTES de palpitar = cheat trivial que quebra o
núcleo do jogo. Precisamos esconder a resposta enquanto a rodada está aberta, sem
quebrar o Realtime de `rounds` (que entrega abertura/fechamento e timer).

## Forças em jogo
- Anti-cheat é o coração do jogo (mesmo princípio do D3/guesses).
- `rounds` precisa continuar com SELECT público das OUTRAS colunas (pergunta,
  status, ends_at) e seguir no Realtime.
- RLS no Postgres é por LINHA, não por coluna — uma policy de SELECT libera a
  linha inteira. Não resolve "esconder uma coluna".
- Time pequeno, sem apetite para view materializada / tabela separada agora.

## Alternativas consideradas

### Alternativa A — GRANT de coluna (revoke SELECT da coluna p/ anon/authenticated)
- **Como funciona**: `revoke select on rounds from anon, authenticated` e
  `grant select (todas EXCETO correct_answer)`. Idem `questions.answer`. service_role
  bypassa GRANT, então as Server Actions ainda leem.
- **Prós**: nativo do Postgres; granularidade exata de coluna; Realtime intacto
  (publication não muda; cliente só não recebe a coluna sem privilégio); zero código.
- **Contras**: precisa relistar colunas no GRANT a cada nova coluna de `rounds`
  (manutenção); GRANT é por papel, não condicional (host vê via service_role no server).
- **Custo de reverter**: baixo (um GRANT/REVOKE).
- **Verdict**: ESCOLHIDA.

### Alternativa B — mover correct_answer para tabela separada com RLS deny-all
- **Prós**: RLS resolve; coluna isolada.
- **Contras**: join extra; mais schema; over-engineering p/ um campo. **Verdict**: descartada.

### Alternativa C — não persistir snapshot, só question_id; resolver resposta no fechamento
- **Contras**: perde histórico imutável (se a pergunta do banco mudar, rodada antiga
  fica inconsistente); ainda precisaria esconder questions.answer. **Verdict**: descartada.

## Decisão
GRANT de coluna (Alternativa A). Revogar o SELECT das colunas `rounds.correct_answer`
e `questions.answer` para `anon` e `authenticated`; reconceder as demais colunas.
A resposta só trafega ao cliente via `get-room-state` (service_role), que a expõe
quando a rodada está `closed` (todos) ou, durante `open`, **apenas para o host**
(flag `isHost`, pois é o apresentador).

## Consequências

### Positivas
- Jogador não consegue ler a resposta por REST/Realtime/DevTools enquanto open.
- Realtime de `rounds` segue funcionando (timer, abertura, fechamento).
- Host (apresentador) vê a resposta durante a rodada, sem brecha para o jogador.

### Negativas / Trade-offs aceitos
- O GRANT lista colunas explicitamente: **toda nova coluna em `rounds` precisa ser
  adicionada ao GRANT** senão fica invisível ao cliente (pode parecer "sumiu").

### Mitigações
- Comentário no SQL e nota neste ADR; checklist no review de migrations futuras de `rounds`.

## Restrições arquiteturais resultantes
- `correct_answer`/`answer` NUNCA são lidas pelo client anon/authenticated. Só via
  service_role nas Server Actions, filtrado por estado (open/closed) e papel (isHost).
- Toda migration que adicionar coluna a `rounds` deve reconceder o SELECT dessa coluna.

## Impacto nos agentes
- **Lucas**: migration 005 com revoke/grant; start-round sorteia e lê answer via
  service_role; get-room-state ganha parâmetro isHost.
- **Renata**: host vê resposta no painel durante open; jogador nunca.
- **Otávio**: revisar que nenhuma query do client pede correct_answer/answer.
- **Sofia**: lógica de sorteio sem-repetição é a parte pura testável.
- **Nina**: validar em TM-002 (atualiza TM-001).

## Revisão futura
- Se `rounds` ganhar muitas colunas e o GRANT virar fardo, reavaliar Alternativa B.

## Referências
- TM-002 (atualiza TM-001) — Information disclosure da resposta.
- ADR-001 (Realtime), migration 002 (RLS), migration 005 (esta decisão).
