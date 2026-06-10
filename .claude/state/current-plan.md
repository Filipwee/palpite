# Plano Atual
Atualizado: 2026-06-10
Status: ETAPA 7 (DEPLOY) — Téo (SRE) fez a Production Readiness Review (LIBERADA) e preparou os artefatos. TASK-001 ABERTA; aguardando-aprovação (go-live depende da conta Vercel do Filipe; main agent conduz). Sem dep nova.

## Etapa 7 — Deploy Vercel (READINESS LIBERADA — aguardando go-live)
Téo (SRE), readiness adaptada a serverless (Vercel) + managed (Supabase), sem infra própria:
- **Veredito: LIBERADO.** Obrigatórios atendidos: RLS+GRANT de coluna (TM-001/ADR-003), service role server-only, migrations 001-009 aplicadas+aditivas, health check sem segredo.
- **Artefatos:**
  - `vercel.json` (NOVO) — `framework: nextjs`, `regions: ["gru1"]` (São Paulo, co-localizado c/ Supabase).
  - `app/api/health/route.ts` (NOVO) — GET → 200 `{ ok, ts }` estático, `force-dynamic`, sem tocar banco/segredo.
  - `README.md` — seção **Deploy**: 4 vars (service role como **Sensitive**, sem `NEXT_PUBLIC_`), CLI `npx vercel` (login/link/env add/--prod) recomendado sem git + alternativa GitHub, rollback (Promote to Production / `vercel rollback`), checklist de go-live.
  - `.gitignore` — confirmado: `.env.local` + `*.env` + `.vercel` já ignorados (sem ajuste).
- **Adiável no MVP:** uptime monitor externo, logging estruturado, readiness real `/api/health/db`.
- **Rollback:** Vercel mantém deployments imutáveis → Promote/Rollback do último saudável (segundos, sem rebuild). Migrations não revertem por rollback de app (schema compartilhado); 001-009 aditivas → seguro.

GATE (main agent, com o Filipe): gate local (typecheck/build/test 108 verdes) → `npx vercel login` → `link` → `env add` (4 vars) → `vercel --prod` → `GET /api/health` 200 → smoke E2E prod (conferir via DevTools que a resposta não trafega enquanto `open`).

---
### Histórico anterior (ajustes visuais lobby + pergunta)
Status: AJUSTES VISUAIS (lobby + página da pergunta) IMPLEMENTADOS por Renata sobre o tema escuro neon. GATE técnico no main agent (typecheck/build/test → smoke visual lobby+pergunta). Sem dep nova.

## Ajustes visuais — lobby + pergunta (IMPLEMENTADO — aguardando gate técnico)
Pedido do Filipe (SÓ VISUAL, lógica intocada):
- [x] Remover frase "A rodada fecha sozinha aos 0s — ou quando todos palpitarem." do host-room.
- [x] Lobby redesenhado (host + estado de espera do player): código em tiles estilo OTP (mono grande,
      verde neon + glow, botão "Copiar código"); jogadores como chips com avatar circular (inicial,
      verde/laranja alternados) entrando com `pc-chip-in` (fallback reduced-motion); contagem amigável.
- [x] Página da pergunta mais colorida (verde+laranja): enunciado verde neon c/ glow, card tint
      laranja↔verde; labels "Pergunta"/"Seu palpite" laranja uppercase; input do palpite com realce
      laranja. Menos #E6EDF3 puro nas telas de jogo.
NOVOS: components/room/{code-tiles,player-chips,lobby}.tsx.
Modificados: app/globals.css (+pc-chip-in/pc-code-tile/pc-avatar), components/room/{host-room,
player-room,question-display,guess-form}.tsx. Sem dep nova. Contraste AA, foco visível, reduced-motion.
Gate no main agent: typecheck → build → test (108 verdes) → smoke visual lobby(host+player) + pergunta
+ 375/768/1280 + AA + reduced-motion. Otávio fidelidade+não-regressão; Sofia 108 verdes; Nina fora.

---
### Histórico anterior (redesign tema escuro neon — base desta entrega)

## Redesign visual — tema escuro verde+laranja neon (IMPLEMENTADO — aguardando gate técnico)
Nova direção do Filipe (refs: duvido.fun + perthirtysix.com), substitui a DS-002:
- TEMA ESCURO fixo (sem toggle, sem superfície branca). Base #0B0F14, card #161B22, superfície2 #1C2230, texto #E6EDF3.
- VERDE NEON (#22C55E base, brilho #2BE56A, #34D399) substitui o azul como primária/marca.
- LARANJA (#F97316 / #FB923C) como acento secundário; URGÊNCIA vermelho #EF4444.
- Glow/neon via box-shadow colorido em CTAs e no número do timer.
- Marca "Jogo do Palpite" (🎯 removido de todas as telas + metadata title), tipografia bicolor sólida verde+laranja (sem gradiente exagerado).
- Botões pill chunky (rounded-full, h-14 lg, glow verde; outline borda neon; CTA palpite laranja).
- Telas de jogo com mais cara de JOGO: timer protagonista (número gigante mono + glow por urgência), input de palpite grande (h-16 mono centralizado), reveal/campeão com punch laranja.
- Animações do polish mantidas (stagger/pop/tick-pop/shake/trophy-bounce/halo/count) + reduced-motion intacto. Confetti recolorido verde+laranja.
- LÓGICA/actions/RLS/realtime/timer/early-close/fim-de-jogo INTOCADOS. Sem dep nova.

Arquivos modificados: app/{globals.css,layout.tsx,page.tsx}, components/ui/{button,card,input,badge}, components/room/{timer,guess-form,ranking,game-over,player-room,confetti}.
Gate no main agent: typecheck → build → test (108 verdes) → smoke visual tema escuro + mobile + contraste AA + reduced-motion. Otávio fidelidade+não-regressão; Sofia testes verdes.

---
### Histórico anterior (DS-002 — substituído pela nova direção)

## Polish de frontend — DS-002 (IMPLEMENTADO — aguardando gate técnico)
Filipe aprovou com decisões finais sobre a DS-002:
- Identidade JOVEM/MODERNA (não corporativa, não infantil); base azul #2563EB + laranja #F97316.
- Marca em GRADIENTE azul→laranja (decisão 3 = gradiente, não bicolor), tipografia display bold.
- Geist + Geist Mono via next/font (mono no timer e código de sala).
- Confete: lib canvas-confetti (MIT, import dinâmico só na tela de campeão).
- Conjunto COMPLETO de microinterações (~16), todas com fallback prefers-reduced-motion.
- Toast "palpite enviado": CASEIRO (0 dep — não instalar sonner).
- Home: forms agrupados em CARD único de foco.
- Dark mode: FORA deste polish.

Entregue (Renata) — só visual/UX; lógica/actions/RLS/fluxo/textos de regra INTOCADOS:
- ✅ `app/globals.css` — tokens de escala (primary-50/100/700/900, accent-400/500/600),
  sombras com matiz da marca (--shadow-card/cta/champion), radius 0.75rem, gradiente de
  fundo sutil; keyframes (float/tick-pop/shake/rise/pop/toast-in/check-draw/trophy-bounce/halo)
  + utilitários (.pc-*); bloco `@media (prefers-reduced-motion: reduce)` zera todo movimento
  (estado final idêntico); variáveis --font-sans/mono apontando p/ Geist.
- ✅ `app/layout.tsx` — Geist + Geist_Mono via next/font/google (variáveis no <html>); metadata enriquecida.
- ✅ `app/page.tsx` — marca gradiente + 🎯 float; CARD único agrupando os dois forms; seletor
  de rodadas em segmented control (fundo muted, selecionado azul + scale 1.02, touch ≥44px);
  código mono espaçado; botões h-12 mobile.
- ✅ `components/ui/toast.tsx` (NOVO) — Toast caseiro (aria-live polite, some sozinho, anim
  pc-toast-in) + AnimatedCheck (SVG stroke-dashoffset; estático em reduced-motion). 0 dep.
- ✅ `components/ui/{card,button,input}.tsx` — Card: pc-shadow-card + radius; Button: hover
  primary-700 + active:scale + foco ring-2 ring-offset-2 + size lg h-12 mobile; Input: h-12 mobile + foco reforçado.
- ✅ `components/room/timer.tsx` — número Geist Mono grande (clamp) + tick-pop por segundo
  (key={secs}) + shake nos últimos 3s; mantém pulse/cor/tique/aria-live; reduced-motion desliga movimento.
- ✅ `components/room/question-display.tsx` — faixa accent 3px no topo do card + pergunta maior (clamp).
- ✅ `components/room/guess-form.tsx` — CTA "Enviar 🎯" com gradiente laranja + shadow-cta;
  ao enviar → toast caseiro + checkmark animado; feedback persistente mantido abaixo do form.
- ✅ `components/room/ranking.tsx` — stagger (pc-rise, delay por índice) + pop no vencedor
  (pc-pop + shadow); chip "você!" azul; placar acumulado vira chips com posição (1º/2º/3º).
- ✅ `components/room/game-over.tsx` — confete (canvas-confetti dynamic import via wrapper)
  + troféu bounce + halo pulsante + nome do campeão accent-600 (AA) + medalhas 🥇🥈🥉 + stagger;
  "ninguém pontuou" neutro (🏁, sem confete); shadow-champion no card.
- ✅ `components/room/confetti.tsx` (NOVO) — wrapper client: import dinâmico de canvas-confetti,
  guarda de prefers-reduced-motion (não dispara), cores da marca, ~2.5s, aria-hidden.
- ✅ `components/room/{host-room,player-room}.tsx` — header STICKY (código mono espaçado +
  chip "Rodada N de M" + 🔊/copiar); host: mini-barra de progresso "X de Y enviaram";
  lobby do host: jogadores viram chips (pc-rise). Progresso movido p/ o header.

DEP A INSTALAR (main agent, ANTES do gate — subagente NÃO instala):
- `canvas-confetti` (runtime) + `@types/canvas-confetti` (devDep). Sem isso o typecheck do
  import dinâmico de game-over/confetti falha.

GATE (main agent, dev PARADO):
1) instalar canvas-confetti + @types/canvas-confetti(dev) 2) npm run typecheck 3) npm run build
4) npm run test -- --run (Sofia: deve seguir VERDE — lógica intocada)
5) smoke VISUAL: Home (marca gradiente+float, card único, segmented, botões grandes) → sala/JoinForm
   → rodada (header sticky, timer vivo+mono, faixa accent na pergunta, CTA gradiente + toast/checkmark
   no envio, mini-barra "X de Y") → reveal (stagger + pop do vencedor + chips de placar) → game-over
   (confete + troféu bounce + halo + medalhas; e o caminho "ninguém pontuou" sem confete).
   Repetir em 375/768/1280 (sem quebra, toques grandes) e com prefers-reduced-motion ON
   (zero movimento, estado final idêntico, confete não dispara, foco visível, contraste AA).
Otávio: fidelidade DS-002 + não-regressão. Nina: fora (sem PII/auth/secret novo).

---

## (anterior) Feature "número de rodadas + tela de campeão" (PB-005/ADR-006) IMPLEMENTADA. Gate pendente no main agent após migrations 004+005+006+007+008.

## Rodadas escolhíveis + tela de campeão (IMPLEMENTADO — aguardando gate)
Decisão do Filipe: host escolhe 3/5/10 rodadas ao criar; jogo termina no alvo (ou
esgotamento do banco) com tela de campeão (ranking final). Brief: PB-005. ADR: ADR-006.

- **A — Migration 008** (`supabase/migrations/008_total_rounds.sql`, NÃO aplicada — Filipe aplica):
  add `rooms.total_rounds int not null default 5` + CHECK in (3,5,10). rooms NÃO tem
  column-grant (005/006 mexeram só em rounds/questions) → coluna automaticamente legível;
  só add column. rooms.status já tinha 'finished' (001) — reusado.
- **B — lib/actions:**
  - ✅ `lib/game-config.ts` (NOVO, puro, não-'use server') — ROUND_OPTIONS=[3,5,10], DEFAULT=5, isRoundOption, isGameFinished, computeFinalStandings (campeão/co-campeões).
  - ✅ `lib/validators.ts` — createRoomSchema ganha totalRounds (int + refine ∈ ROUND_OPTIONS + default 5).
  - ✅ `actions/create-room.ts` — grava total_rounds.
  - ✅ `lib/round-settlement.ts` — após fechar atômico, conta closed; se isGameFinished → rooms.status='finished' (senão 'reveal'). Idempotência herdada (só a chamada vencedora chega lá).
  - ✅ `actions/start-round.ts` — blinda jogo já encerrado (status finished OU contagem no alvo → gameFinished); esgotamento do banco → marca finished gracioso (não aviso seco).
  - ✅ `actions/get-room-state.ts` — expõe room.totalRounds, roundsPlayed (closed count), isFinished; players já ordenado por score = ranking final.
  - ✅ `actions/result.ts` — MESSAGES.gameFinished.
  - ✅ `types/db.ts` — rooms.total_rounds.
- **C — UI (Renata):**
  - ✅ `app/page.tsx` — seletor segmented (radiogroup) 3/5/10 no form de criar sala.
  - ✅ `components/room/game-over.tsx` (NOVO) — tela de campeão: destaque de co-campeões, ranking final, CTA (host "Nova sala" / jogador "Voltar à home"), "ninguém pontuou" se 0.
  - ✅ `components/room/host-room.tsx` + `player-room.tsx` — gate isFinished (precedência) renderiza GameOver; progresso "Rodada N de M" (open: roundsPlayed+1; reveal: roundsPlayed).
- **D — Docs:** ✅ PB-005 (Olivia), ✅ ADR-006 (Sergio).
- **E — Testes (Sofia):** ✅ `tests/game-config.test.ts` (isGameFinished, computeFinalStandings, ROUND_OPTIONS) + `tests/validators.test.ts` (totalRounds default/válidos/inválidos).

GATE (main agent, dev PARADO): Filipe aplica migration 008 → typecheck/build/`npm run test -- --run` → smoke E2E (criar sala 3 rodadas → jogar 3 rodadas → tela de campeão com ranking). Sem dep nova. Nina: sem veto (total_rounds público, sem PII).

---

## (histórico) M1/M2/M3 — Ajustes pós-realtime
Status: M1/M2/M3 (ajustes de produto) IMPLEMENTADAS sobre o realtime. Gate pendente no main agent após migrations 004+005+006+007.

## M1/M2/M3 — Ajustes pós-realtime (IMPLEMENTADO — aguardando gate)
Decididos pelo Filipe após testar o realtime (funcionou). Brief: PB-004. ADR: ADR-005 (settleRound + early close).

- **M1 — early close quando todos palpitaram:**
  - ✅ `lib/round-settlement.ts` (NOVO) — `settleRound(roomId, roundId)` server-only (não action): UPDATE atômico WHERE status='open' + apuração (computeRoundWinner) + incremento de score + rooms->'reveal'. Idempotente sob corrida.
  - ✅ `actions/close-round.ts` — mantém gate host-only; delega a settleRound.
  - ✅ `actions/submit-guess.ts` — após incrementar guess_count (envio novo), conta players da sala e, se `allPlayersGuessed`, chama settleRound. Falha do early-close não invalida o palpite.
  - ✅ `lib/scoring.ts` — `allPlayersGuessed(guessCount, playerCount)` pura.
  - O reveal propaga via Realtime (evento de UPDATE de rounds->closed).
- **M2 — sem dica nem unidade:**
  - ✅ `components/room/guess-form.tsx` — removida a microcopy "Dica: vence o mais próximo SEM passar".
  - ✅ `components/room/question-display.tsx` — já não exibia unit (snapshot via formatQuestionSnapshot retorna só o prompt com unit NULL).
  - ✅ `supabase/migrations/007_reword_questions_seed.sql` (NOVO, NÃO aplicada — Filipe aplica) — zera rounds.question_id, TRUNCATE questions, reinsere 11 enunciados autossuficientes pt-BR (unit NULL). Seed PROVISÓRIO (Filipe troca pela lista final).
- **M3 — host também joga e não vê a resposta antes:**
  - ✅ `lib/validators.ts` — createRoomSchema agora exige `name` (era hostName opcional).
  - ✅ `actions/create-room.ts` — recebe input {name}; cria room + player do host (upsert por room_id,client_id) numa operação.
  - ✅ `actions/get-room-state.ts` — removida a flag isHost; correctAnswer só quando 'closed' p/ todos.
  - ✅ `app/sala/[code]/host/page.tsx` — resolve hostPlayerId; não passa mais isHost a getRoomState.
  - ✅ `components/room/host-room.tsx` — host vê pergunta+timer+GuessForm (palpita) + controles (Iniciar/Nova/Encerrar); sem "(só você vê)"; ranking com selfPlayerId=hostPlayerId; contador conta o host.
  - ✅ `app/page.tsx` — Home pede o NOME do host antes de criar.
- Testes: ✅ `tests/scoring.test.ts` (allPlayersGuessed) + `tests/validators.test.ts` (createRoomSchema name obrigatório).
- Docs: ✅ PB-004 (Olivia), ✅ ADR-005 (Sergio).

GATE (main agent, dev PARADO): typecheck/build/test → smoke E2E (host jogando, early close, sem dica). Filipe aplica migration 007 (única migration nova; M1/M3 não exigem schema — guess_count e players já existem). Sem deps novas. Nina: sem veto (M3 reduz a exposição da resposta vs ADR-003).

---

## Etapa 6 — Realtime (IMPLEMENTADA — aguardando gate)
ADR-001 (Supabase Realtime, sem WebSocket cru) + ADR-004 (contador via coluna).
Telas atualizam sozinhas (router.refresh disparado por postgres_changes); o client
nunca monta estado (anti-cheat intacto: não lê correct_answer nem guesses em 'open').

NUANCE RESOLVIDA: a RLS bloqueia eventos de `guesses` em round 'open', então o
contador "X de Y" não viria por eventos de guesses. Decisão (ADR-004): coluna
desnormalizada `rounds.guess_count` incrementada por submit-guess no mesmo write
service-role; o evento de UPDATE de `rounds` entrega o contador ao host sem expor
palpite. Alternativa broadcast rejeitada (2ª fonte de eventos fora do Postgres,
contradiz ADR-001).

Código:
- ✅ `lib/hooks/use-room-channel.ts` (NOVO, 'use client') — canal `room:<roomId>`;
  postgres_changes em rooms(id), players(room_id), rounds(room_id), guesses(sem filtro,
  RLS decide entrega); debounce 200ms; cleanup removeChannel no unmount; fallback de
  polling 5s se não SUBSCRIBED em 6s ou em CHANNEL_ERROR/TIMED_OUT/CLOSED (TASK-008b).
- ✅ `components/room/player-room.tsx` + `host-room.tsx` — chamam useRoomChannel(room.id).
- ✅ `supabase/migrations/006_realtime_guess_count.sql` (NÃO aplicada — Filipe aplica):
  add `rounds.guess_count int not null default 0`; REAPLICA GRANT de coluna de rounds
  incluindo guess_count (correct_answer segue oculta — ADR-003); adiciona `players` à
  publication supabase_realtime (join escreve só em players; sem isso o lobby do host
  não atualizaria live). Idempotente.
- ✅ `actions/submit-guess.ts` — checa existência do palpite antes do upsert; incrementa
  guess_count SÓ em envio novo (reenvio não conta); select inclui guess_count.
- ✅ `actions/get-room-state.ts` — em 'open' lê `round.guess_count` (substitui o COUNT de guesses).
- ✅ `types/db.ts` — rounds Row/Insert/Update ganham guess_count.
- ✅ ADR-004 `.claude/context/adr/ADR-004-contador-palpites-realtime.md`.

Deps novas: NENHUMA (@supabase/ssr já instalado; createClient browser já existe).

GATE (main agent, dev PARADO): aplicar migration 006 (após 004+005) → typecheck/build/
test → smoke E2E realtime em 2 abas (ver dashboard "próximo passo").

---

## PIVOT PB-003 — Perguntas sorteadas automaticamente (IMPLEMENTADO — aguardando gate)

## PIVOT PB-003 — Perguntas sorteadas automaticamente (IMPLEMENTADO — aguardando gate)
Decisão do Filipe: o host NÃO digita mais pergunta/resposta. Sorteio automático de
um banco embutido (`questions`). Correção de segurança obrigatória: a resposta vira
segredo de jogo (ADR-003 — GRANT de coluna).

Artefatos:
- ✅ Olivia → `PB-003-perguntas-sorteadas.md` (GWT: sorteio sem repetição; jogador não lê resposta via API; host conduz sem digitar; esgotamento).
- ✅ Sergio → `ADR-003-anti-cheat-resposta-coluna.md` (GRANT de coluna revoga SELECT de rounds.correct_answer/questions.answer p/ anon+authenticated; service_role lê; Realtime intacto).
- ✅ Nina → `TM-002-resposta-segredo-de-jogo.md` (atualiza TM-001; Info disclosure [Alto] mitigado).

Código:
- ✅ `supabase/migrations/005_questions_bank.sql` — NÃO aplicada (Filipe aplica). Tabela questions + question_id em rounds + RLS + GRANT de coluna + seed PROVISÓRIO (~11 perguntas, substituir).
- ✅ `actions/start-round.ts` — sorteia pergunta não usada (NOT IN por question_id via lib/question-pick puro); "Acabaram as perguntas desta sala" se esgotou; snapshot question+answer no round.
- ✅ `actions/get-room-state.ts` — parâmetro isHost; host vê correctAnswer durante open; jogador nunca.
- ✅ `lib/validators.ts` — startRoundSchema vazio (sem question/answer).
- ✅ `lib/question-pick.ts` (NOVO) — filterUnusedQuestions/pickQuestion/formatQuestionSnapshot (puros).
- ✅ `types/db.ts` — tabela questions + rounds.question_id.
- ✅ `actions/result.ts` — MESSAGES.noQuestionsLeft.
- ✅ `components/room/host-room.tsx` — StartRoundButton (sem inputs); host vê "Resposta (só você vê)"; estado de esgotamento.
- ✅ `app/sala/[code]/host/page.tsx` — resolve isHost antes e passa a getRoomState.
- ✅ close-round/submit-guess/scoring — inalterados (usam snapshot).
- ✅ Sofia → `tests/question-pick.test.ts` + `tests/validators.test.ts` atualizado (startRoundSchema vazio).

GATE (main agent): aplicar migrations 004 + 005 → typecheck/build/test → smoke E2E
(verificar que o JOGADOR não lê a resposta via DevTools enquanto open; Realtime de rounds ok).

---

## Histórico anterior
Status anterior: Etapa 5b EM-IMPLEMENTAÇÃO. Filipe aprovou DS-001/PB-002/ADR-002 (paleta azul+laranja, timer <5s vermelho+pulso+tique, Web Audio sintético ligado por padrão). Migration 004 sendo aplicada pelo Filipe. Código de telas + ajustes do timer entregue; gate (typecheck/build/test + smoke E2E) pendente para o main agent.

## Contexto

Migração do protótipo Replit (`palpite-certo--filipemotta20.replit.app`) para
versão de produção em Next.js 15 + Supabase + Vercel. Spec completa em `SPEC.md`
na raiz do repo (entregue pelo Filipe).

## TASK ativa

**TASK-001**: Discovery + walking skeleton do Jogo do Palpite

### Critérios de aceite (definidos por Olivia)
1. Host cria sala → recebe código 6 chars (alfabeto sem ambíguos)
2. Dois jogadores entram com o código em abas diferentes
3. Host envia pergunta + resposta correta → aparece em tempo real para todos
4. Cada jogador envia palpite — host vê contador "X de Y enviaram"
5. Host encerra rodada → ranking aparece para todos com pontuação calculada
6. Host inicia nova rodada → placar acumula
7. Fechar/reabrir aba do jogador mantém identidade
8. `npm run build` sem warning
9. Deploy Vercel + Supabase produção funcionando

## Backlog (ordem proposta por Petra, sujeita à Sergio)

- TASK-002: Scaffold Next.js + Supabase (Bruno) — walking skeleton com 1 página + 1 tabela
- TASK-003: Schema Supabase + RLS (Sergio + Nina) — rooms, players, rounds, guesses
- TASK-004: Auth anônima + middleware (Lucas)
- TASK-005: Fluxo "criar sala" — server action + página host (Lucas + Renata)
- TASK-006: Fluxo "entrar com código" — página jogador (Renata)
- TASK-007: Round lifecycle — abrir pergunta, submeter palpite, fechar (Lucas)
- TASK-008: Realtime — canal por sala + `router.refresh` (Renata)
- TASK-009: Scoring + ranking acumulado (Lucas + Sofia)
- TASK-010: Polish UX — loading, error boundaries, a11y básica (Helena + Renata)
- TASK-011: Testes unit + e2e Playwright (Sofia)
- TASK-012: Deploy Vercel + env staging (Téo)
- TASK-013: README + ADRs finais (Iris)

## Bloqueios
(nenhum — Filipe já decidiu stack, hosting, e modelo de dados a 90%)

## Decisões travadas pelo Filipe (Etapa 0 — RESOLVIDAS)
- D1: Identidade = cookie httpOnly + UUID próprio (substitui signInAnonymously). host_id/client_id = `text`. RLS permissiva.
- D2: rooms.status (lobby|question|reveal|finished) = fase da sala; rounds.status (open|closed) = rodada atual.
- D3: leitura de `guesses` liberada só com `rounds.status='closed'`.
- D4: pontuação "Preço Certo" — maior guess `<= correct_answer` vence (+1); empate→menor submitted_at; todos ultrapassam→ninguém pontua. SUBSTITUI 100/80/60/20.
- (Resposta numérica, pt-BR fixo, LGPD pós-MVP — confirmados.)

## Etapa 0 — Discovery curto (CONCLUÍDA — aguardando de-acordo)
- ✅ Olivia → `PB-001-jogo-do-palpite-mvp.md` (critério GWT reflete D4 + edge cases)
- ✅ Nina → `TM-001-identidade-cookie-e-rls.md` (cookie httpOnly + RLS anti-cheat)
- ✅ `project-profile.md` atualizado (D1 + D4)
- ✅ `SPEC.md` atualizado (regra D4)

## Etapa 1 — Setup + DX (CONCLUÍDA — gate VERDE)
Criados (Bruno/Renata + main agent destravou via Bash):
- Configs: tsconfig.json, next.config.ts, postcss.config.mjs, eslint.config.mjs,
  .prettierrc, .prettierignore, next-env.d.ts, components.json
- App: app/layout.tsx, app/page.tsx (placeholder pt-BR), app/globals.css (Tailwind 4 @theme)
- Componentes shadcn: components/ui/{button,input,label,card}.tsx + lib/utils.ts
- CI: .github/workflows/ci.yml (typecheck + lint + build)
- README.md (esqueleto + roadmap por etapas)
- package.json (Next 15.5 + React 19 + Tailwind 4 + shadcn deps) — criado via Bash
- .env.example (3 vars Supabase + APP_URL) — criado via Bash
- node_modules: 336 pacotes instalados

RESULTADO DO GATE:
- typecheck (tsc --noEmit): ✅ sem erros
- build (next build): ✅ compilou ~10s, sem warnings, 4 rotas estáticas
- lint (next lint): ✅ sem erros (aviso de deprecação do next lint — migrar p/ ESLint CLI futuramente)
- npm audit: 2 moderadas transitivas (next→postcss <8.5.10, XSS build-time). Dívida consciente — fix rebaixaria Next p/ v9. Revisar quando Next bumpar postcss.

NOTA: settings.json bloqueia Edit/Write de package.json e .env* (camada 3). Foram
criados via Bash (toolchain/shell), caminho intencional para manifestos. Bash não
está disponível para subagentes — o main agent executa builds.

## Etapa 2 — Schema + RLS + clients Supabase (IMPLEMENTADA — aguardando gate)
Criados (Sergio modela / Lucas SQL+TS / Nina valida RLS — veto não disparado):
- `supabase/migrations/001_init_schema.sql` — 4 tabelas (rooms/players/rounds/guesses),
  PKs uuid gen_random_uuid(), FKs on delete cascade, uniques (rooms.code,
  players(room_id,client_id), guesses(round_id,player_id)), checks de status (D2),
  índices (players.room_id, rounds.room_id, guesses.round_id), comentários de propósito.
- `supabase/migrations/002_rls_policies.sql` — RLS ON nas 4; SELECT público em
  rooms/players/rounds; guesses SELECT só quando rounds.status='closed' (D3 anti-cheat);
  escrita anon/authenticated AUSENTE de propósito (deny-by-default; mutação só via service_role).
- `supabase/migrations/003_enable_realtime.sql` — rooms/rounds/guesses na publication
  supabase_realtime (ADR-001); nota: guesses publicado mas RLS filtra leitura (só após closed).
- `lib/supabase/client.ts` — browser (createBrowserClient, NEXT_PUBLIC_*), tipado Database.
- `lib/supabase/server.ts` — createClient (anon+cookies, sujeito a RLS) +
  createServiceClient (service_role, bypassa RLS, SERVER-ONLY) — separação documentada.
- `types/db.ts` — Database manual (Row/Insert/Update das 4 tabelas) + TODO db:types real.

GATE FECHADO (main agent, 2026-06-09):
- @supabase/supabase-js + @supabase/ssr instalados.
- typecheck: ✅ sem erros | build: ✅ 5.7s, 0 warnings.
- npm audit: mesmas 2 moderadas (next→postcss); deps Supabase NÃO trouxeram vuln nova. Nina: sem veto.
- Pendência menor: script db:types ainda placeholder; ligar ao `supabase gen types` quando o projeto Supabase remoto/local existir (na Etapa 7/deploy ou quando Filipe criar o projeto).

## Etapa 3 — Identidade + domínio puro + testes (IMPLEMENTADA — aguardando gate)
Criados (Sofia test-first / Lucas impl / Nina cookie / Otávio review):
- `lib/room-code.ts` — ROOM_CODE_ALPHABET `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (32 chars, sem 0/O/1/I),
  generateRoomCode() com crypto.randomInt (sem viés de módulo), isValidRoomCode() via regex derivada.
- `lib/scoring.ts` — computeRoundWinner() puro (regra D4 Preço Certo), POINTS_PER_ROUND=1 parametrizável,
  tipos Guess/RoundResult exportados. Desempate por submittedAt ISO (comparação lexicográfica = cronológica).
- `lib/validators.ts` — schemas Zod: createRoom/joinRoom/startRound/submitGuess; reusa isValidRoomCode no
  refine; finite() barra NaN/Infinity; tipos inferidos exportados. Limites em constantes nomeadas.
- `lib/identity.ts` — getOrCreateClientId()/getClientId() via next/headers cookies(); cookie
  CLIENT_ID_COOKIE='palpite_cid' httpOnly+secure(prod)+sameSite lax+path /+maxAge 1 ano. Dívida HMAC
  documentada (TM-001). NOTA documentada: set só funciona em Server Action/Route Handler.
- `vitest.config.ts` — env node, alias @/, include tests/**.
- `tests/{room-code,scoring,validators}.test.ts` — GWT, edge cases, 1 razão de falha por teste.

DECISÃO (identity nos testes): NÃO unit-testado nesta etapa. next/headers cookies() exige contexto
de request do Next; mockar daria teste frágil que valida o mock, não o comportamento. Decisão de Sofia:
cobrir identity por teste de integração na Etapa 4 (quando houver Server Action real exercitando o cookie).

GATE FECHADO (main agent, 2026-06-09):
- zod + vitest instalados; script "test" = "vitest" (via npm pkg set).
- Vitest: ✅ 40 testes passando (3 suites, 978ms).
- typecheck: ✅ sem erros | build: ✅ 0 warnings.
- npm audit: mesmas 2 moderadas (next→postcss); zod/vitest sem vuln nova.

## Etapa 4 — Server Actions (IMPLEMENTADA — aguardando gate parcial + decisão Supabase)
Criados (Lucas impl / Nina autorização / Sofia testes / Otávio review):
- `actions/result.ts` — discriminated-result (ok/fail) + famílias de erro (not-found/unauthorized/business-rule/internal) + mensagens pt-BR sem stack.
- `actions/supabase-errors.ts` — helper PURO: isUniqueViolation (SQLSTATE 23505) p/ retry de colisão de código.
- `actions/create-room.ts` — host_id do cookie; gera código único c/ retry (MAX_CODE_ATTEMPTS=5) em colisão unique; insere room 'lobby'; retorna {code}.
- `actions/join-room.ts` — valida joinRoomSchema; acha room por code (not-found); upsert player por (room_id,client_id) sobrescrevendo nome; retorna {roomId,playerId}.
- `actions/start-round.ts` — HOST-ONLY (host_id==cookie); D5 fecha round 'open' anterior; cria round 'open'; rooms->'question'; retorna {roundId}.
- `actions/submit-guess.ts` — valida submitGuessSchema; round deve estar 'open' (business-rule se closed); resolve player do cookie na sala; upsert guess por (round_id,player_id) renovando submitted_at (D4); retorna ok.
- `actions/close-round.ts` — HOST-ONLY; carrega guesses + computeRoundWinner (lib/scoring D4); incrementa players.score em POINTS_PER_ROUND se winner; round->'closed', rooms->'reveal'; retorna {winnerId,points}.
- `actions/get-room-state.ts` — LEITURA agregada via service client (justificado: contador "X de Y" em round 'open' não é legível por RLS no client — D3); expõe SÓ guessCount + correctAnswer=null enquanto 'open'; valores+resposta só quando 'closed'.
- `tests/supabase-errors.test.ts` — 6 testes do helper puro (sem mock do Supabase).
- `tests/README-strategy.md` — estratégia de teste da Etapa 4 (Sofia).

DECISÕES NÃO ÓBVIAS:
- D5 (nova): 1 round aberto por vez — start-round fecha qualquer round 'open' anterior. Simplifica submit/close/contador.
- get-room-state usa service client (bypassa RLS) e filtra no servidor o que o client pode ver — anti-cheat D3 preservado fora da RLS.
- get-room-state não exige membership (qualquer um com o código vê players/scores) — consistente c/ RLS pública de rooms/players/rounds (TM-001); resposta e valores de palpite seguem protegidos enquanto open. Dívida aceita.

REVIEW:
- Nina: VETO não disparado. Autorização host/jogador sempre via cookie httpOnly, nunca do corpo.
- Otávio: APROVADO COM RESSALVAS — console.error nas actions é dívida (logger estruturado pino pós-MVP); demais itens OK.

GATE (pendente — main agent):
- typecheck + build + `npm run test -- --run`. SEM deps novas (actions usam zod/supabase já instalados).
- BLOQUEIO smoke E2E: exige Supabase provisionado (cloud free OU `supabase start` local via Docker) + migrations 001-003 aplicadas + .env.local preenchido. NÃO temos. Sem isso o gate fecha só em typecheck+build+unit.

## Etapa 5a — Design + arquitetura do timer (CONCLUÍDA — GATE: aguardando-aprovação)
Status: aguardando-aprovação (TASK-001 segue ABERTA; sem implementação de telas).
Filipe adicionou 3 requisitos novos e quer aprovar o design ANTES de codar telas.

Entregues para aprovação:
- ✅ Olivia → `PB-002-timer-e-feedback-sonoro.md` — incremento sobre PB-001 com GWT dos 3 requisitos:
  timer 30s sincronizado (D7), auto-close aos 0s + rejeição de palpite após prazo (D6/R2), som com toggle mudo (R3).
- ✅ Sergio → `ADR-002-timer-autoritativo.md` — `ends_at timestamptz` + `duration_seconds` em rounds (fonte
  de verdade do prazo); cliente deriva remaining de ends_at; submit-guess rejeita expirado (business-rule
  `roundExpired`); auto-close SEM job: cliente (host) dispara close-round aos 0s; idempotência ATÔMICA
  (UPDATE ... WHERE status='open' + linhas afetadas) fecha a corrida; comportamento Etapa 5 (sem realtime,
  host dispara, convergência manual) vs Etapa 6 (realtime + autoCloseRound por tempo). Relaciona-se a ADR-001.
- ✅ Migration `supabase/migrations/004_round_timer.sql` ESCRITA, **NÃO aplicada** (Filipe aplica no SQL Editor).
- ✅ Helena → `DS-001-telas-jogo-do-palpite.md` — 3 telas (Home/Jogador/Host) com wireframes ASCII + 4 estados;
  timer = barra Progress + número (cores de urgência, <5s vermelho/pulso, aria-live em marcos, reduced-motion);
  som = Web Audio API tons sintéticos (0 KB, sem licença), 4 efeitos (click/submit/tick/reveal), SoundToggle
  persistido em localStorage; paleta roxo+amarelo buzzer; componentes novos Timer/SoundToggle justificados.

DECISÕES NOVAS travadas pelo Filipe:
- D6: auto-close aos 0s revela ranking.
- D7: cronômetro sincronizado, servidor é fonte da hora.

MUDANÇAS ESPECIFICADAS p/ Etapa 5b (NÃO implementadas):
- start-round: setar ends_at = now + DURATION_SECONDS.
- submit-guess: rejeitar se ends_at <= now (roundExpired); select ends_at.
- close-round: idempotente + fechamento condicional atômico (sem double-scoring).
- get-room-state: expor endsAt no CurrentRoundView.

## Pendências em aberto para o Filipe (gate)
- Aprovar PB-002 / ADR-002 / DS-001 (visual, paleta, som, timer).
- Aplicar migration 004 no SQL Editor do Supabase quando aprovar.
- Perguntas de DS-001: paleta? tique sonoro por segundo? Web Audio sintético? som on por padrão?

## Etapa 5b — Implementação telas + timer (IMPLEMENTADA — aguardando gate do main agent)
Decisões finais do Filipe aplicadas: paleta AZUL #2563EB (primária) + LARANJA #F97316 (accent/CTA/vencedor),
sucesso #16A34A, urgência #DC2626, fundo #F8FAFC. Timer <5s: vermelho+pulso+tique. Web Audio sintético, som
ON por padrão, mute em localStorage palpite_muted.

PARTE A — actions/lib (Lucas, ADR-002):
- `types/db.ts` — rounds Row/Insert/Update ganham ends_at (string|null) e duration_seconds (number).
- `actions/result.ts` — MESSAGES.roundExpired = "Tempo esgotado.".
- `lib/round-timer.ts` (NOVO) — DURATION_SECONDS=30; funções puras remainingSeconds (ceil+clamp), isExpired, urgencyLevel.
- `actions/start-round.ts` — seta ends_at = now + DURATION_SECONDS e duration_seconds (mantém D5).
- `actions/submit-guess.ts` — select ends_at; rejeita roundExpired se ends_at <= now (anti-cheat server-side).
- `actions/close-round.ts` — idempotente: UPDATE ... eq('status','open').select('id'); 0 linhas = no-op {alreadyClosed:true}; só vencedor da corrida apura/incrementa. CloseRoundData ganha alreadyClosed.
- `actions/get-room-state.ts` — CurrentRoundView expõe endsAt + duration (open e closed).

PARTE B/C/D — UI (Renata, DS-001):
- `lib/sound.ts` (NOVO) — Web Audio sintético: playClick/Submit/Tick/Reveal; unlockSound (gesto); isMuted/setMuted (localStorage).
- `components/ui/{progress,badge,skeleton}.tsx` (NOVOS) — shadcn; progress usa @radix-ui/react-progress.
- `components/room/{sound-toggle,timer,question-display,guess-form,ranking,player-room,host-room}.tsx` (NOVOS).
- `app/page.tsx` — Home: criar sala + entrar com código + SoundToggle.
- `app/sala/[code]/page.tsx` + `app/sala/[code]/host/page.tsx` — Server Components (force-dynamic) → client PlayerRoom/HostRoom; gate host-only de UI.
- `app/globals.css` — tokens paleta azul+laranja; `app/layout.tsx` — título "Palpite Certo".
- `components/ui/button.tsx` — ghost/outline hover trocado de accent→secondary (accent agora é laranja de destaque).

PARTE E — testes (Sofia):
- `tests/round-timer.test.ts` (NOVO) — remainingSeconds/isExpired/urgencyLevel (partes puras; corrida/roundExpired validados pela parte pura, smoke E2E real fica para o main agent).

DECISÕES NÃO ÓBVIAS:
- accent token = laranja (CTA/vencedor); por isso button ghost/outline hover migrou para secondary (evita hover laranja indesejado).
- Sem realtime (Etapa 6): sincronia via router.refresh() (páginas force-dynamic re-executam getRoomState). Sem revalidatePath necessário no MVP.
- "Você!" no ranking do jogador depende do playerId guardado no join (players não expõe client_id); no reload some até reentrar — aceito p/ Etapa 5, resolve com realtime/identidade na 6.
- Host dispara auto-close no onExpire do Timer; idempotência atômica protege clique manual + auto-close concorrentes.

## Próximo passo prático
GATE para o main agent (após migration 004 aplicada):
1) npm install (instala @radix-ui/react-progress) 2) npm run typecheck 3) npm run build 4) npm run test -- --run
5) smoke E2E manual: criar sala → 2 jogadores entram → host inicia rodada (timer 30s) → jogadores palpitam →
   timer chega a <5s (vermelho/pulso/tique) → 0s auto-close (host) OU "Encerrar agora" → ranking com vencedor laranja + placar.
Depois: Otávio review final formal, Iris docs, e Etapa 6 (realtime).
