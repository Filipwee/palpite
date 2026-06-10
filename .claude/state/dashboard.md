# Dashboard do Projeto
Atualizado: 2026-06-10 (ETAPA 7 — DEPLOY: Téo (SRE) fez a Production Readiness Review — LIBERADA — e preparou os artefatos. GATE de go-live aguardando a conta Vercel do Filipe; main agent conduz o deploy interativo.)

## 🚦 GATE ATIVO — Etapa 7 (Deploy): readiness LIBERADA, aguardando go-live do Filipe
🟢 Téo (SRE) — Production Readiness Review adaptada a serverless (Vercel) + managed (Supabase), sem infra própria → **LIBERADO**:
- **Segurança runtime (obrigatório, OK):** RLS em todas as tabelas + GRANT de coluna escondendo respostas (TM-001/ADR-003); `SUPABASE_SERVICE_ROLE_KEY` server-only (sem `NEXT_PUBLIC_`, só em lib/supabase/server.ts + actions/*).
- **Migrations:** 001-009 já aplicadas no Supabase prod (projeto jsctsvvtwylxbzzfrrin, São Paulo) e aditivas → rollback de app é seguro (schema compartilhado).
- **Health check:** `GET /api/health` → 200 `{ ok, ts }` estático, sem tocar banco nem segredo.
- **Co-localização:** `vercel.json` fixa região `gru1` (São Paulo) junto do Supabase → menor latência das Server Actions.
- **Adiável no MVP:** uptime monitor externo, logging estruturado (pino), readiness real `/api/health/db`.
Artefatos criados: `vercel.json`, `app/api/health/route.ts` (NOVO), README seção **Deploy** (4 vars + service role Sensitive + CLI `npx vercel` sem git / alt GitHub + rollback + checklist go-live). `.gitignore` já cobre `.env.local`/`*.env`/`.vercel`. **Sem dep nova.**
⏳ Gate no main agent (com o Filipe): rodar gate local (typecheck → build → test) → `npx vercel login` → `link` → `env add` (4 vars, service role Sensitive) → `vercel --prod` → conferir `/api/health` 200 → smoke E2E em prod (resposta não trafega em `open`).

---

## 🚦 GATE ATIVO — Ajustes visuais lobby + pergunta IMPLEMENTADOS, aguardando gate técnico
🟢 SÓ VISUAL sobre o tema escuro neon (lógica/actions/RLS/realtime INTOCADOS):
1. **Removida** a frase "A rodada fecha sozinha aos 0s — ou quando todos palpitarem." do host-room.
2. **Lobby redesenhado** (host + estado de espera do player): CÓDIGO da sala em **tiles estilo OTP**
   (cada caractere num quadradinho mono grande, verde neon + glow, botão "Copiar código" integrado);
   jogadores como **chips arredondados** com avatar circular (inicial em verde/laranja alternados),
   entrando com animação `pc-chip-in` (fallback reduced-motion). Componentes novos:
   `code-tiles.tsx`, `player-chips.tsx`, `lobby.tsx` (compartilhado host+player).
3. **Página da pergunta** mais colorida (verde+laranja): enunciado em verde neon com glow + card com
   borda/tint laranja↔verde; label "Pergunta"/"Seu palpite" em laranja (uppercase); input do palpite
   com realce laranja. Menos branco puro nas telas de jogo.
Arquivos: `app/globals.css` (+pc-chip-in/pc-code-tile/pc-avatar), `components/room/{host-room,
player-room,question-display,guess-form}`, NOVOS `components/room/{code-tiles,player-chips,lobby}`.
**Sem dep nova.** Contraste AA mantido (verde/laranja claros sobre escuro), foco visível, reduced-motion.
⏳ Gate no main agent (dev PARADO): `npm run typecheck` → `npm run build`
→ `npm run test -- --run` (108 devem seguir verdes — só visual) → smoke VISUAL (lobby host+player,
página da pergunta, 375/768/1280, contraste AA, reduced-motion).
Otávio: fidelidade + não-regressão. Sofia: 108 verdes. Nina fora (sem PII/auth/secret).

---

## (anterior) Redesign tema escuro verde+laranja neon
🟢 Filipe rejeitou o polish anterior (gradiente azul/laranja, vibe game-show) e definiu
NOVA direção visual (refs: duvido.fun + perthirtysix.com): **TEMA ESCURO fixo** (sem toggle,
zero superfície branca) + paleta **VERDE NEON** (#22C55E / brilho #2BE56A / #34D399) substituindo
o azul + **LARANJA** (#F97316 / #FB923C) como acento + **glow neon** (box-shadow colorido) em
CTAs e timer. Marca renomeada **"Jogo do Palpite"** (emoji 🎯 removido de TODAS as telas +
metadata title). Botões **pill chunky** (rounded-full, glow). Telas de jogo com mais cara de JOGO
(timer protagonista número gigante; input de palpite grande). Renata implementou — **lógica/actions/
RLS/realtime/timer/early-close/fim-de-jogo INTOCADOS** (só visual). Animações do polish e
reduced-motion mantidos. Confetti recolorido verde+laranja.
Arquivos: `app/{globals.css,layout.tsx,page.tsx}`, `components/ui/{button,card,input,badge}`,
`components/room/{timer,guess-form,ranking,game-over,player-room,confetti}`.
**Sem dep nova** (canvas-confetti já presente).
⏳ Gate no main agent (dev PARADO): `npm run typecheck` → `npm run build`
→ `npm run test -- --run` (108 devem seguir verdes — só visual) → smoke VISUAL (cada tela no
tema escuro + 375/768/1280 + contraste AA + reduced-motion).
Otávio: fidelidade da nova direção + não-regressão. Sofia: testes verdes (lógica intocada).
Nina fora (sem PII/auth/secret novo).

---

## Status geral
🟢 NOVA FEATURE (rodadas escolhíveis + tela de campeão — PB-005/ADR-006) IMPLEMENTADA:
- **Host escolhe 3/5/10 rodadas** ao criar a sala (seletor segmented na Home; ROUND_OPTIONS em lib/game-config.ts; default 5; validado no servidor).
- **Fim de jogo automático:** quando o nº de rodadas apuradas (closed) atinge o alvo, `settleRound` marca `rooms.status='finished'` (em vez de 'reveal') → Realtime leva todos à **tela de campeão** (components/room/game-over.tsx). Se o banco de perguntas esgotar antes, `start-round` finaliza graciosamente (mesma tela, não aviso seco).
- **Desempate do campeão:** maior score; empate de score no topo = **co-campeões**; ninguém pontua (todos 0) = "ninguém pontuou". Lógica pura em computeFinalStandings.
- **Progresso "Rodada N de M"** no host e no jogador.
- Migration 008 (add rooms.total_rounds + CHECK in (3,5,10); rooms NÃO precisa column-grant — confirmado). Filipe aplica.
⏳ Gate PENDENTE no main agent (dev PARADO): typecheck/build/test + smoke E2E (criar sala 3 rodadas → jogar 3 → tela de campeão). Sem dep nova. Nina sem veto (total_rounds público).

---
### Histórico: REALTIME + M1/M2/M3 (anterior)
🟢 REALTIME validado pelo Filipe + 3 MUDANÇAS DE PRODUTO (M1/M2/M3) IMPLEMENTADAS:
- **M1 — early close:** quando o nº de palpites = nº de jogadores, a rodada fecha imediatamente no servidor (antes do timer). Lógica de apuração+fechamento extraída para `lib/round-settlement.settleRound` (ADR-005), reusada por close-round (host/auto-close) e submit-guess (early). Atômica + idempotente (UPDATE WHERE status='open').
- **M2 — sem dica/unidade:** removida a microcopy de dica do guess-form e a exibição de unidade; migration 007 reescreve o seed com enunciados autossuficientes (unit NULL). Filipe aplica 007.
- **M3 — host joga:** create-room recebe nome e cria o player do host; a tela do host = tela do jogador (pergunta+timer+guess-form) + controles; a resposta NÃO aparece antes do reveal para ninguém (removido isHost reveal). Contador "X de Y" conta o host.
⏳ Gate PENDENTE no main agent (dev PARADO): typecheck/build/test + smoke E2E (host jogando, early close, sem dica). Filipe aplica migration 007.

## Projeto ativo
**jogo-do-palpite** — multiplayer de palpite numérico estilo "Preço Certo".
- **Stack ativo:** `nextjs` (Next.js 15 App Router + Supabase + Vercel)
- **Perfil:** `production`
- **Modo:** `lean` (TASK-001 Discovery — brief/TM curtos)

## Feature em andamento
**TASK-001** — walking skeleton. Fase: **Etapa 6 (Realtime) IMPLEMENTADA — aguardando gate (typecheck/build/test + smoke E2E realtime) no main agent**.
- **Modo:** `completo` (full-stack, anti-cheat de tempo, 3 telas).

## Decisões travadas (Filipe)
- D1: Identidade = cookie httpOnly + UUID próprio (substitui signInAnonymously). host_id/client_id = `text`.
- D2: rooms.status (lobby|question|reveal|finished) = fase da sala; rounds.status (open|closed) = rodada.
- D3: leitura de `guesses` liberada só com `rounds.status='closed'` (anti-cheat estrutural via RLS).
- D4: pontuação "Preço Certo" — vence o maior guess `<= correct_answer`, +1 ponto; empate→menor submitted_at; todos ultrapassam→ninguém pontua. SUBSTITUI 100/80/60/20.
- D5: 1 round aberto por vez (start-round fecha o anterior).
- D6: aos 0s a rodada fecha automaticamente e revela o ranking (ADR-002).
- D7: cronômetro sincronizado — servidor é fonte da hora via rounds.ends_at (ADR-002).
- PIVOT (PB-003): pergunta sorteada do banco `questions` sem repetição na sala; host não digita. Resposta = segredo até reveal (ADR-003 — GRANT de coluna).
- ADR-004 (Realtime): contador "X de Y" via coluna `rounds.guess_count` desnormalizada (submit-guess incrementa em envio novo); evento de UPDATE de rounds entrega o contador sem expor palpites. players adicionado ao Realtime (join escreve só em players).
- M1 (ADR-005): rodada fecha quando todos palpitaram; apuração extraída p/ `settleRound` (lib/), atômica+idempotente; 3 gatilhos convergem.
- M2: jogador não vê dica nem unidade; enunciados autossuficientes (seed migration 007, unit NULL/ignorada).
- M3: host também joga e NÃO vê a resposta antes do reveal (REVERTE o reveal antecipado de PB-003/ADR-003 — flag isHost removida). Host criado como player em create-room.

## Artefatos da Etapa 0
- `.claude/context/briefs/PB-001-jogo-do-palpite-mvp.md` (Olivia)
- `.claude/context/security/TM-001-identidade-cookie-e-rls.md` (Nina)
- `.claude/project-profile.md` atualizado (D1 + D4)
- `SPEC.md` atualizado (regra D4)

## Últimas 5 entregas
- 2026-06-09 — Rodadas+Campeão (PB-005/ADR-006): migration 008 (rooms.total_rounds + CHECK 3/5/10, NÃO aplicada), lib/game-config.ts (NOVO: ROUND_OPTIONS, isGameFinished, computeFinalStandings — puros), validators (totalRounds union+default 5), create-room (grava), round-settlement (gatilho finished no fechamento da última rodada), start-round (esgotamento→finished gracioso + blindagem de jogo encerrado), get-room-state (totalRounds/roundsPlayed/isFinished), components/room/game-over.tsx (NOVO tela campeão), host-room/player-room (gate isFinished + progresso "rodada N de M"), app/page (seletor segmented 3/5/10), result.gameFinished, types/db.ts (total_rounds). Tests: game-config.test.ts (NOVO) + validators atualizado. Sem dep nova.
- 2026-06-09 — M1/M2/M3: lib/round-settlement.ts (NOVO — settleRound atômico+idempotente, ADR-005), close-round delega, submit-guess (early close: conta players, allPlayersGuessed em lib/scoring), create-room (recebe nome + cria player do host), get-room-state (remove isHost reveal), validators (createRoomSchema name obrigatório), host-room (host joga: question+timer+guess-form+controles), host page (hostPlayerId), guess-form (remove dica), app/page (Home pede nome do host), migration 007 (reescrita seed autossuficiente, NÃO aplicada). Artefatos: PB-004, ADR-005. Tests: scoring(allPlayersGuessed)+validators atualizados. Sem dep nova.
- 2026-06-09 — Etapa 6 (Realtime): lib/hooks/use-room-channel.ts (NOVO — canal por sala + debounce 200ms + fallback polling 5s), integrado em player-room/host-room; migration 006 (rounds.guess_count + reaplica GRANT de coluna incl. guess_count + players na publication); submit-guess incrementa guess_count em envio novo; get-room-state lê a coluna; types/db.ts (guess_count). ADR-004 (decisão do contador). Sem dep nova.
- 2026-06-09 — PIVOT PB-003: migration 005 (tabela questions + question_id em rounds + GRANT de coluna + seed PROVISÓRIO ~11 perguntas), start-round (sorteio sem repetição), get-room-state (isHost), validators (startRoundSchema vazio), types/db.ts (questions+question_id), lib/question-pick.ts, host-room (StartRoundButton sem inputs + estado "acabaram as perguntas"), host page (isHost). Artefatos: PB-003, ADR-003, TM-002. Tests: question-pick.test.ts + validators atualizado.
- 2026-06-09 — Etapa 5b (impl): types/db.ts (ends_at/duration), actions start/submit/close-round + get-room-state (ADR-002), lib/round-timer.ts + lib/sound.ts, ui/{progress,badge,skeleton}, room/{sound-toggle,timer,question-display,guess-form,ranking,player-room,host-room}, app/page + sala/[code] + host + globals.css (paleta azul+laranja) + layout, tests/round-timer.test.ts. Dep nova: @radix-ui/react-progress.
- 2026-06-09 — Etapa 5a (GATE): PB-002 (timer+som), ADR-002 (timer autoritativo), migration 004 (não aplicada), DS-001 (3 telas+som+timer). Aprovada pelo Filipe.
- 2026-06-09 — Etapa 4: actions/{result,supabase-errors,create-room,join-room,start-round,submit-guess,close-round,get-room-state}.ts + tests/supabase-errors.test.ts + tests/README-strategy.md.
- 2026-06-09 — Etapa 3: lib/{room-code,scoring,validators,identity}.ts + tests/{room-code,scoring,validators}.test.ts + vitest.config.ts.
- 2026-06-09 — Etapa 2: migrations 001-003 + RLS + clients Supabase + types/db.ts (gate verde).
- 2026-06-09 — PB-001 (brief), TM-001 (threat model), profile + SPEC alinhados a D1/D4.

## Métricas
- Build: ✅ verde (next build, 5.7s, 0 warnings) — 2026-06-09 (Etapa 2)
- Testes: ✅ 46 passando (Vitest, 4 suites) — room-code, scoring, validators, supabase-errors
- Tasks fechadas: 0 | Tasks abertas: 1 (TASK-001)

## Próximo passo prático
Main agent (após migrations 004+005+006+007 aplicadas pelo Filipe, dev PARADO): npm run typecheck → npm run build → npm run test -- --run; depois smoke E2E (2 abas): host cria sala digitando NOME → vira player e palpita; jogador entra; host inicia rodada → host e jogador veem pergunta+timer+form de palpite, SEM dica e SEM unidade; quando TODOS (host incluso) palpitarem → rodada fecha na hora (early close) e o ranking revela em ambas SEM esperar o timer; conferir via DevTools que a resposta NÃO trafega enquanto open (nem pro host). Em seguida: Otávio review final + Iris docs (README + CHANGELOG: limites free tier Supabase Realtime — TASK-013).
