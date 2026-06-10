# ADR-002: Timer de rodada autoritativo no servidor (30s, auto-close, sem job)
Data: 2026-06-09
Status: proposto — aguardando aprovação do Filipe
Autor: Sergio (architect)
Contexto da TASK: TASK-001 (Etapa 5a) — requisitos R1/R2 do PB-002
Relaciona-se com: ADR-001 (Supabase Realtime)

## Contexto
O PB-002 (D6/D7) exige um cronômetro de 30s por rodada onde **o servidor é a
fonte da hora**: todos veem o mesmo tempo restante (inclusive quem entra
atrasado), a rodada **fecha sozinha aos 0s**, e palpites após o prazo são
**rejeitados no servidor**. Hoje `rounds` não guarda nada sobre prazo — só
`created_at` e `status`. O hosting é Vercel serverless (sem processo
long-running, sem cron trivial no MVP — ver ADR-001). Precisamos decidir
**onde mora o prazo**, **como o cliente o consome**, e **quem dispara o
fechamento** sem um job de servidor.

Por que agora: a decisão precede as telas (Etapa 5b) e a integração realtime
(Etapa 6), porque define schema (migration) e o contrato de `submit-guess` /
`close-round` que a UI vai consumir.

## Forças em jogo
- Servidor = fonte de verdade do tempo (D7) — o relógio do cliente não é confiável.
- Vercel serverless: **não há** worker/cron barato no MVP para "fechar aos 0s".
- Anti-cheat: esconder o campo na UI não basta — o servidor tem de recusar palpite tardio.
- Simplicidade > extensibilidade nesta fase (MVP, time de 1 pessoa).
- Etapa 5 ainda **não tem realtime** (chega na 6) — a solução precisa funcionar (degradada) sem ele.

## Decisão

### 1. Schema — coluna `ends_at timestamptz` em `rounds` (migration 004)
Adicionar **duas** colunas a `rounds`:
- `duration_seconds int not null default 30` — duração da rodada (fixa em 30 no MVP, mas explicitada p/ evoluir sem migration futura).
- `ends_at timestamptz` — **instante absoluto de término**, calculado na abertura como `now() + duration_seconds`.

**Por que `ends_at` absoluto e não derivar de `created_at + duration` no cliente:**
- O cliente derivar `created_at + duration` exige confiar que o relógio dele bate com o do banco. Guardar `ends_at` **já resolvido pelo Postgres** (`now()`) dá um instante absoluto único; o cliente só calcula `ends_at - Date.now()` e corrige o drift uma vez (ver item 3).
- `ends_at` separado permite, no futuro, **estender** o prazo (ex.: host dá +15s) sem recomputar a partir de `created_at`. `created_at` continua sendo o registro histórico de quando abriu; `ends_at` é a regra do jogo.
- `duration_seconds` documenta a intenção e habilita duração configurável depois (fora do escopo agora).

`ends_at` é **nullable** por compatibilidade: rodadas antigas (sem a coluna) ficam null. Regra: **se `ends_at` é null, não há timer** (comportamento legado = só fecha manual). As rodadas novas sempre o preenchem.

### 2. `start-round` passa a definir `ends_at`
Na criação da rodada (`actions/start-round.ts`), o insert inclui:
```ts
ends_at: new Date(Date.now() + DURATION_SECONDS * 1000).toISOString()
```
**Refinamento recomendado (melhor que o acima):** definir `ends_at` no **banco**,
não no Node, para não depender do relógio da função serverless. Duas formas:
- (a) `duration_seconds` na linha + trigger/`default` que faz `now() + interval`; ou
- (b) inserir e atualizar com expressão SQL `now() + (duration_seconds || ' seconds')::interval`.
Como o supabase-js não envia expressão SQL crua num `.insert()`, a forma pragmática no MVP é uma **RPC/SQL** ou simplesmente confiar no `Date.now()` do Node (drift de função serverless é pequeno, < centenas de ms). **Decisão MVP: usar `Date.now()` no Node** (simples, drift desprezível); anotar como dívida trocar por `now()` do Postgres via RPC se o drift incomodar. `correctAnswer`/`question` seguem como hoje.

### 3. Cliente consome `ends_at` e corrige drift uma vez
A UI recebe `ends_at` (ISO) via `getRoomState`. Ao montar, calcula o offset entre
o relógio local e o servidor **uma vez** e conta regressivamente:
```
remainingMs = new Date(ends_at).getTime() - Date.now()
```
Quem entra atrasado vê `remainingMs` já reduzido (D7 atendido). O número exibido
é `ceil(remainingMs / 1000)` limitado a [0, duration].

### 4. `submit-guess` rejeita palpite após o prazo (anti-cheat server-side)
Adicionar verificação **no servidor**, após confirmar que a rodada está `open`:
```
if (round.ends_at && new Date(round.ends_at).getTime() <= Date.now()) {
  return fail(MESSAGES.roundExpired); // nova mensagem: "Tempo esgotado."
}
```
Família de erro: **business-rule** (input válido, viola regra de tempo). Adicionar
`roundExpired` em `actions/result.ts`. Isso garante R2#7: nem a UI atrasada nem
latência permitem gravar palpite tardio. `submit-guess` passa a `select` também
`ends_at` na query da rodada.

### 5. Auto-close aos 0s SEM job de servidor — cliente dispara, idempotência protege
Não há cron no MVP (Vercel serverless). Estratégia:
- Quando o relógio derivado do servidor (item 3) atinge 0, o **cliente chama `close-round`**.
- **Host** é o disparador preferencial (ele já tem autorização host-only que `close-round` exige hoje).
- **Idempotência obrigatória** em `close-round`: se a rodada já está `closed`, é **no-op** que retorna sucesso (sem reapurar score, sem reescrever). Ver item 6 — isso requer ajuste em `close-round`.

**Corrida entre múltiplos disparos:** hoje só o host fecha (autorização host-only).
Mesmo assim, dois cliques/dois timers do mesmo host poderiam disparar dois
`close-round` quase juntos. A guarda de idempotência tem de ser **atômica**:
fechar com `UPDATE ... WHERE id = ? AND status = 'open'` e **checar quantas linhas
foram afetadas**. Só o disparo que afetou 1 linha apura o score; os que afetaram
0 linhas tratam como no-op. Isso fecha a corrida no nível do banco, sem lock
explícito (ver item 6).

**Jogadores também podem disparar?** No MVP **não** — `close-round` é host-only.
Risco: se o host fechar a aba antes dos 0s, ninguém dispara o auto-close e a
rodada fica "aberta" (mas `submit-guess` já rejeita por `ends_at` expirado, então
ninguém pontua indevidamente; o ranking só não revela até o host voltar).
**Mitigação Etapa 6** (com realtime): permitir que **qualquer** cliente dispare o
auto-close via uma action `autoCloseRound` que **não exige host** mas só funciona
quando `ends_at` já passou (autorização pelo tempo, não pela identidade). A
idempotência atômica já cobre a corrida de N jogadores disparando juntos. Fica
registrado como tarefa da Etapa 6 para não inflar o escopo agora.

### 6. Ajuste de idempotência em `close-round` (especificação, implementar na 5b)
Hoje `close-round` carrega a rodada e fecha sem checar se já estava fechada — e
o `UPDATE status='closed'` não condiciona ao estado anterior, então uma segunda
chamada **reapuraria e reincrementaria o score**. Mudança especificada:
1. Após carregar `round`, se `round.status === 'closed'` → retornar `ok` no-op
   (idealmente com os dados já apurados, ou `winnerId` recomputável; no MVP basta `ok` no-op).
2. Tornar o fechamento condicional e atômico:
   `UPDATE rounds SET status='closed' WHERE id=? AND status='open'` e usar a
   contagem de linhas afetadas como "ganhei a corrida". **Só** quem fechou de fato
   (1 linha) incrementa o score. Quem viu 0 linhas afetadas retorna no-op.
   - supabase-js: `.update(...).eq('id', roundId).eq('status','open').select('id')`
     → se o array vier vazio, perdeu a corrida → no-op.
3. Ordem importa: **primeiro** ganhar a corrida do fechamento (passo 2), **depois**
   apurar+incrementar score, **depois** `rooms.status='reveal'`. Isso evita
   double-scoring sob disparos concorrentes.

> Nota: a apuração lê `guesses` antes de fechar hoje. Na versão idempotente,
> reordenar para fechar-condicional primeiro; reler guesses após ganhar a corrida.
> O detalhe fino fica para a 5b (Lucas implementa, Otávio revisa, Sofia testa a corrida).

## Alternativas consideradas

### Alternativa A — derivar prazo de `created_at + duration` no cliente (sem `ends_at`)
- Prós: zero migration de coluna nova (só `duration_seconds`, ou nem isso se 30 hardcoded).
- Contras: cliente precisa de `created_at` + confiar no relógio; estender prazo no futuro é recalcular; menos explícito.
- Custo de reverter: baixo.
- Verdict: **descartada** — `ends_at` absoluto é mais claro e extensível por custo marginal de 1 coluna.

### Alternativa B — auto-close por job/cron de servidor (Vercel Cron / pg_cron / Edge Function agendada)
- Prós: fechamento garantido mesmo sem cliente ativo; servidor 100% autoritativo no disparo.
- Contras: Vercel Cron tem granularidade mínima de 1 min (não serve para 30s); `pg_cron`/Supabase scheduled exige setup e é mais infra para MVP; contradiz "simples de operar" (ADR-001).
- Custo de reverter: médio.
- Verdict: **descartada no MVP**, candidata para pós-MVP se "host fechou a aba" virar problema real. Registrada na revisão futura.

### Alternativa C — manter só fechamento manual do host (sem timer automático)
- Prós: nada a fazer.
- Contras: não atende D6/D7 (requisito travado do Filipe).
- Verdict: **descartada** — contraria requisito explícito.

## Consequências

### Positivas
- Servidor é fonte do prazo (`ends_at`); clientes convergem para o mesmo tempo (D7).
- Anti-cheat de tempo real (server-side) — independe da UI (R2#7).
- Zero infra nova: nenhum job, nenhum vendor (coerente com ADR-001).
- `duration_seconds` deixa porta aberta para duração configurável sem migration.

### Negativas / Trade-offs aceitos
- Auto-close depende de **cliente ativo** no MVP. Se o host sai antes dos 0s, o
  reveal atrasa (mas ninguém pontua tardiamente — `submit-guess` barra). Aceito
  para o MVP; resolvido na Etapa 6.
- `ends_at` definido com `Date.now()` do Node tem drift mínimo de função serverless
  (desprezível < 1s). Dívida: trocar por `now()` do Postgres via RPC se incomodar.
- Sem realtime (Etapa 5), o timer de cada cliente conta de forma independente; só
  convergem visualmente porque derivam do mesmo `ends_at`. O **evento** de
  fechamento de um não aparece na aba do outro até refresh (resolve na Etapa 6).

### Mitigações
- Idempotência atômica em `close-round` cobre disparos concorrentes (item 6).
- `submit-guess` barra palpite tardio independentemente do estado do timer visual.

## Restrições arquiteturais resultantes
- Todo prazo de rodada vive em `rounds.ends_at` (instante absoluto). Cliente nunca é fonte de prazo.
- `close-round` é **idempotente** e usa fechamento condicional atômico (`WHERE status='open'`) — nenhuma reapuração de score.
- `submit-guess` valida `ends_at` server-side antes de gravar.
- Nenhuma duração de timer hardcoded fora de uma constante `DURATION_SECONDS` (default 30) — magic number proibido (coding-standards).

## Comportamento Etapa 5 (sem realtime) vs Etapa 6 (com realtime)
- **Etapa 5**: cada cliente conta seu timer a partir de `ends_at`. Aos 0s, o **host**
  dispara `close-round`. Jogadores percebem o reveal ao recarregar / na próxima leitura
  (`getRoomState`). `submit-guess` já rejeita tardio. Funciona, com convergência manual.
- **Etapa 6** (ADR-001): canal `room:<room_id>` propaga a mudança de `rounds.status`
  → `router.refresh()` revela o ranking a todos sem reload. Introduzir `autoCloseRound`
  (autorização pelo tempo, qualquer cliente dispara) para cobrir "host saiu". Idempotência
  já preparada nesta ADR sustenta os N disparos concorrentes.

## Impacto nos agentes
- **Lucas (5b)**: migration 004 (já escrita — só aplicar); `start-round` seta `ends_at`; `submit-guess` rejeita expirado (`roundExpired`); `close-round` idempotente + fechamento condicional atômico; constante `DURATION_SECONDS`. `getRoomState` passa a expor `endsAt` no `CurrentRoundView`.
- **Renata (5b)**: hook de contagem regressiva derivado de `ends_at`; ao chegar 0, host chama `close-round`.
- **Sofia (5b)**: testar `computeRoundWinner` segue igual; novos testes para rejeição por prazo e para idempotência/corrida de `close-round`.
- **Otávio (5b)**: revisar a corrida de fechamento (linhas afetadas) e ausência de double-scoring.
- **Nina (5b)**: confirmar que rejeição por prazo é server-side; sem PII nova.
- **Iris (fechamento)**: linkar ADR-002 em architecture.md; nota no README sobre o limite "host precisa estar online para auto-close no MVP".

## Revisão futura
Revisitar se: host sair da aba virar problema real (→ Alternativa B / `autoCloseRound`);
ou drift de `Date.now()` serverless ficar perceptível (→ `now()` do Postgres via RPC);
ou surgir necessidade de duração configurável/estender prazo em runtime.

## Migration gerada (NÃO aplicar agora — Filipe aplica no SQL Editor)
`supabase/migrations/004_round_timer.sql` — adiciona `duration_seconds` e `ends_at`.

---
*Autor: Sergio (architect) | A indexar por Iris em architecture.md no fechamento da feature*
