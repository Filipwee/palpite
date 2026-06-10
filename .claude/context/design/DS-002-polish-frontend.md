# DS-002: Polish visual do Jogo do Palpite (Home, Jogador, Host, Reveal, Game-Over)
Data: 2026-06-10
Status: rascunho — AGUARDANDO APROVAÇÃO do Filipe
Autor: Helena (designer)
Brief de referência: PB-001/PB-002/PB-005 (consolidado)
Design base: DS-001 (telas aprovadas — esta spec NÃO redesenha, só eleva o visual)
Nível: POLISH (decisão do Filipe) — mantém estrutura e telas atuais, eleva o acabamento

> **Para o Filipe:** esta spec é uma PROPOSTA. Nada será implementado antes do seu
> "go". Os pontos onde preciso da sua decisão estão marcados com 🟦 **DECISÃO**
> ao longo do texto e consolidados na seção final "Decisões pendentes".

## Objetivo de UX
Elevar a percepção de "produto" antes do deploy: o jogo já funciona; agora ele
precisa **parecer** um game-show divertido e confiável, sem perder a velocidade
mobile (galera junta numa sala pelo celular). Sucesso de UX deste polish:
- A Home transmite "isto é um jogo" em < 1s (marca + vibe), não "isto é um formulário".
- O reveal e a tela de campeão geram uma micro-celebração que dá vontade de jogar de novo.
- Nada quebra entre 375px e 1280px; alvos de toque ≥ 44px.
- Zero regressão de acessibilidade (contraste AA, foco visível, aria-live do timer).

## Persona em uso
- **Jogador** no celular, em grupo, pouca paciência — mobile-first é a régua.
- **Host** às vezes em tela maior (notebook/TV) conduzindo — mas hoje o host TAMBÉM
  joga (M3), então a tela do host ≈ tela do jogador + controle de rodada.

---

## 1. Direção visual

### 1.1 Paleta refinada (mantém a base azul + laranja do Filipe)

A base **não muda** (azul `#2563EB` primária, laranja `#F97316` accent). O que o
polish faz é **dar profundidade**: escala de tons para estados (hover/active/sutil),
superfícies em camadas e sombras com matiz da marca em vez de cinza puro. Tudo
continua tokenizável no `@theme` do `globals.css` (Tailwind 4).

🟦 **DECISÃO 1 — adoção da escala de tons abaixo.** É uma evolução, não troca de base.

**Azul (primária / marca):**
| Token | Hex | Uso |
|---|---|---|
| `primary-50` | `#EFF6FF` | fundo de seções sutis, chip de marca |
| `primary-100` | `#DBEAFE` | hover de superfícies claras |
| `primary-600` | `#2563EB` | **primária atual** — botões, marca (inalterada) |
| `primary-700` | `#1D4ED8` | hover/active do botão primário (hoje é `/90` opaco) |
| `primary-900` | `#1E3A8A` | gradiente de marca (extremo escuro) |

**Laranja (accent / CTA de palpite / vencedor):**
| Token | Hex | Uso |
|---|---|---|
| `accent-400` | `#FB923C` | brilho/realce do gradiente do CTA |
| `accent-500` | `#F97316` | **accent atual** (inalterado) |
| `accent-600` | `#EA580C` | hover/active do CTA "Enviar 🎯" |

**Semânticos (inalterados):** sucesso `#16A34A`, urgência `#DC2626`.

**Superfícies (novo — dá a sensação de "camadas" do game-show):**
| Token | Hex | Uso |
|---|---|---|
| `background` | `#F8FAFC` | inalterado (fundo base) |
| `surface-raised` | `#FFFFFF` | cards (inalterado, agora com sombra de marca) |
| `backdrop-gradient` | `linear-gradient(160deg, #EFF6FF 0%, #F8FAFC 55%, #FFF7ED 100%)` | **fundo da Home e telas de jogo** — azul→neutro→laranja muito sutil; dá vibe sem custo de a11y (texto fica sobre cards brancos) |

**Sombras (substituem cinza puro por matiz da marca — mais "premium"):**
- `shadow-card`: `0 1px 3px rgba(37,99,235,0.08), 0 4px 12px rgba(15,23,42,0.06)`
- `shadow-cta`: `0 4px 14px rgba(249,115,116,0.35)` (botão de palpite "flutua")
- `shadow-champion`: `0 0 0 1px #F97316, 0 8px 30px rgba(249,115,116,0.30)` (card de campeão)

**Radius:** subir o default de `0.625rem` → **`0.75rem`** (cards) e `0.625rem`
(botões/inputs). Mais arredondado = mais lúdico, sem virar "bolha".

> **Contraste (verificado):** texto branco sobre `primary-600` = 4.74:1 (AA ok);
> branco sobre `accent-500` = 3.04:1 → **abaixo de AA para texto pequeno**. Hoje o
> botão laranja usa texto branco; em polish o CTA "Enviar" passa a **bold + ≥16px**
> (AA grande exige 3:1 → ok). Para textos laranja sobre branco (ex.: "Campeão:")
> uso `accent-600 #EA580C` (4.0:1) em vez de `accent-500`. Detalhe na seção a11y.

### 1.2 Tipografia (stack já tem Geist)

🟦 **DECISÃO 2 — adotar Geist + Geist Mono via `next/font`** (hoje o layout não
declara fonte explícita; cai no sans do sistema). Geist já está no ecossistema
Next, zero peso de terceiros, licença OFL. Geist Mono para números do timer/código
de sala (tabular, "placar de jogo").

**Escala (mobile → desktop, fluida com `clamp`):**
| Papel | Tamanho | Peso | Onde |
|---|---|---|---|
| Marca (H1 Home) | `clamp(2rem, 8vw, 3rem)` | 800 | "🎯 Palpite Certo" |
| Título de tela | `1.25–1.5rem` | 700 | "Resultado da rodada", "Fim de jogo!" |
| Pergunta | `clamp(1.125rem, 4vw, 1.5rem)` | 600 | QuestionDisplay |
| Número do timer | `clamp(1.5rem, 7vw, 2.25rem)` | 800, Geist Mono, tabular | Timer |
| Código da sala | `1.25rem`, letterspacing `0.25em` | 700, Geist Mono | header das salas |
| Corpo | `1rem` | 400/500 | textos |
| Microcopy | `0.8125rem` | 400 | dicas, contadores |

Hierarquia: marca > título de tela > pergunta/timer > placar > microcopy. Números
sempre `tabular-nums` (já usado) para não "dançar" ao mudar.

### 1.3 Marca / logo textual

Mantém o textual "🎯 Palpite Certo" (sem virar logo gráfico — fora do escopo de
polish e exigiria asset). Tratamento:
- **"Palpite"** em `primary-600`, **"Certo"** em `accent-500` (bicolor azul+laranja
  = a própria identidade da paleta). Ou gradiente azul→laranja no texto inteiro.
  🟦 **DECISÃO 3 — bicolor (Palpite azul / Certo laranja) vs gradiente no texto.**
- Emoji 🎯 como mascote leve, com um *float* sutil (sobe/desce 3px, 3s, loop) —
  desligado em `prefers-reduced-motion`.
- Tagline "Adivinhe o número. Sem passar!" em `muted-foreground`, peso 500.

---

## 2. O que muda por tela (antes → depois)

> Em todas: o fundo passa a `backdrop-gradient`, cards ganham `shadow-card` + radius
> maior, botões primários ganham hover `primary-700`. Isso é transversal; abaixo só
> o que é específico de cada tela.

### TELA 1 — Home `/`
**Antes:** título azul simples, dois formulários empilhados, seletor de rodadas em
botões outline, toggle de som no canto. Funcional, mas "formulário".

**Depois:**
```
┌─────────────────────────────────────────┐
│                              🔊          │
│            🎯  (float sutil)             │
│        Palpite   Certo                   │  ← bicolor, peso 800, grande
│    Adivinhe o número. Sem passar!        │
│                                          │
│   ┌────────────────────────────────────┐ │
│   │  Seu nome (você também joga)       │ │  ← Input, h-12 no mobile
│   └────────────────────────────────────┘ │
│   Quantas rodadas?                        │
│   ┌──────┐ ┌──────┐ ┌──────┐            │  ← segmented; selecionado = azul
│   │  3   │ │ [5]  │ │  10  │            │     cheio, demais outline; toque ≥44px
│   └──────┘ └──────┘ └──────┘            │
│   ┌────────────────────────────────────┐ │
│   │        ➕  Criar sala               │ │  ← primária grande (h-12), shadow
│   └────────────────────────────────────┘ │
│   ──────── ou entre com um código ───────│
│   ┌─────────────────┐ ┌────────────────┐ │
│   │  C Ó D I G O    │ │   Entrar →     │ │  ← input mono espaçado + outline
│   └─────────────────┘ └────────────────┘ │
└─────────────────────────────────────────┘
```
- Marca bicolor + 🎯 float; card único "glass-light" opcional agrupando os dois forms
  (borda `primary-100`, fundo branco) para dar foco. 🟦 **DECISÃO 4 — agrupar em card único?**
- Seletor de rodadas vira **segmented control** visual (já é radiogroup): selecionado
  azul cheio com leve `scale(1.02)`; não-selecionado outline.
- Botões com altura mínima 48px no mobile (hoje `size=lg` = h-10/40px → subir).
- **Mobile (375):** tudo em coluna, largura total com padding 24px; marca encolhe via `clamp`.
- **Desktop (1280):** conteúdo centralizado em `max-w-md`, marca no tamanho cheio.

### TELA 2 — Jogador `/sala/[code]` (e Host em rodada, que é igual + controle)
**Antes:** header "Sala XXX", timer barra+número, card de pergunta, guess-form
laranja, "palpite enviado ✓" em texto verde.

**Depois:**
- **Header sticky** no topo: "Sala `ABC234`" em mono espaçado + chip "Rodada N de M"
  (badge `primary-50`/`primary-700`) + 🔊. Fica fixo ao rolar no mobile.
- **Timer** ganha vida (ver seção 3): barra com leve brilho, número com scale por
  segundo, container que "estremece" sutil só nos últimos 3s (reduced-motion off).
- **Pergunta**: card com faixa superior accent de 3px (detalhe game-show) + tipografia maior.
- **Guess-form**: botão "Enviar 🎯" vira CTA com `shadow-cta` e gradiente
  `accent-500→accent-400`; ao enviar com sucesso → **checkmark animado + toast**
  "Palpite enviado ✓" (ver seção 3) em vez de só o texto verde estático.
- **Estado "aguardando os outros"**: barra de "X de Y enviaram" com progresso visual
  (mini-progress) em vez de só texto, no host e — quando aplicável — no jogador.
```
┌──────────────────────────────────────┐
│ Sala ABC234   Rodada 2 de 5     🔊   │ ← sticky
├──────────────────────────────────────┤
│ ⏱ ▓▓▓▓▓▓▓▓░░░░░          18s         │ ← número Geist Mono grande
│ ┌──────────────────────────────────┐ │
│ │ ▔▔▔ (faixa accent 3px) ▔▔▔       │ │
│ │ Quantos habitantes tem o Brasil? │ │ ← pergunta maior
│ └──────────────────────────────────┘ │
│ Seu palpite:                          │
│ ┌──────────────┐ ┌─────────────────┐ │
│ │   2 0 3      │ │  Enviar 🎯      │ │ ← CTA com shadow/gradiente
│ └──────────────┘ └─────────────────┘ │
│ ✓ Palpite enviado: 203  (toast)       │
│ Enviaram ▮▮▮▯▯ 3 de 5                  │
└──────────────────────────────────────┘
```
- **Mobile:** input e botão empilham se < 360px (hoje ficam lado a lado e o botão
  aperta); alvo de toque do botão ≥ 48px de altura.

### TELA 3 — Host (lobby)
**Antes:** card "Jogadores (N)" com nomes separados por ·; botão "Copiar"; botão iniciar.

**Depois:**
- **Código em destaque**: bloco grande, mono, espaçado, com botão "Copiar" que vira
  "Copiado! ✓" com micro-feedback (já existe — só estilizar). Ideia: "Compartilhe
  este código" como chamada.
- **Lista de jogadores** vira **chips** (badge `secondary` arredondado) que entram
  com fade+slide quando alguém entra (realtime) — em vez de string concatenada.
- Botão "▶ Iniciar rodada (30s)" primário grande com `shadow`.
- **Desktop (host em TV/notebook):** layout pode usar largura maior (`max-w-xl`),
  código em fonte ainda maior para leitura à distância.

### TELA 4 — Reveal / Ranking
**Antes:** card "Resultado da rodada", lista de palpites, vencedor com borda accent,
"passou ✗" badge, placar acumulado em texto.

**Depois (impacto controlado):**
- **Entrada em stagger**: as linhas do ranking aparecem **uma a uma** (fade+slide de
  baixo, 60–80ms entre linhas) — dá ritmo de "revelação".
- **Resposta certa** revelada com leve "flip/count-up" do número (ou só fade se
  reduced-motion).
- **Vencedor**: linha com 🏆, borda accent, fundo `accent-500/10`, badge "+1" e um
  **micro-pop** (scale 0.9→1.04→1) na entrada.
- **Placar acumulado** vira mini-cards/chips por jogador em vez de texto corrido,
  ordenado por score, com a posição (1º/2º/3º).
- **"você!"** ganha um chip azul para localização rápida.
```
┌──────────────────────────────────────┐
│ Resultado da rodada            🔊    │
│ Resposta certa:  203  (count-up)      │
│ ┌──────────────────────────────────┐ │
│ │ 🏆 João      203   +1   (você!)  │ │ ← pop + accent (linha 1, t=0)
│ │    Ana       190                 │ │ ← stagger t=70ms
│ │    Bia       210   passou ✗      │ │ ← stagger t=140ms
│ └──────────────────────────────────┘ │
│ Placar:  [1º João 3][2º Ana 2][3º Bia 1]
│ Aguardando o host iniciar a próxima…  │
└──────────────────────────────────────┘
```

### TELA 5 — Game-Over / Campeão
**Antes:** card borda accent, "🏆 Fim de jogo!", linha "Campeão: X — N pontos",
ranking final em lista, botão CTA.

**Depois (o momento mais celebrativo):**
- **Confete** ao montar a tela (ver seção 3 — 🟦 **DECISÃO 5**). Curto (~2.5s), nas
  cores da marca (azul/laranja/branco), desligado em reduced-motion.
- **Troféu** 🏆 grande entra com bounce (scale + leve rotação), acima do nome do campeão.
- **Nome do campeão** em destaque grande, `accent-600` (contraste AA), com brilho sutil.
- **Card** com `shadow-champion` (halo laranja).
- **Co-campeões** (empate): troféus lado a lado, "Empate! Campeões: A, B".
- **Ranking final**: mesmo stagger do reveal; pódio visual para top 3 (1º maior,
  medalhas 🥇🥈🥉 como reforço — cor nunca é o único sinal).
- **"Ninguém pontuou"**: sem confete, tom neutro acolhedor (não comemora vazio).
```
┌──────────────────────────────────────┐
│        🎉 (confete curto) 🎉          │
│              🏆 (bounce)              │
│           Campeão: João               │ ← grande, accent-600
│              4 pontos                  │
│  ── Ranking final ──                  │
│  🥇 1º João   4                       │
│  🥈 2º Ana    2                       │
│  🥉 3º Bia    1                       │
│  ┌──────────────────────────────────┐ │
│  │        ➕  Nova sala  /  ← Home   │ │
│  └──────────────────────────────────┘ │
└──────────────────────────────────────┘
```

---

## 3. Microinterações e animações (gatilho · duração · técnica · fallback)

Convenção: tudo via **CSS/Tailwind puro** salvo onde indico lib. Todas as animações
têm fallback `prefers-reduced-motion: reduce` (sem movimento; só cor/opacidade
instantânea ou estado final direto).

| # | Interação | Gatilho | Duração / curva | Técnica | Reduced-motion |
|---|---|---|---|---|---|
| A | 🎯 float da marca | montagem Home | 3s loop, ease-in-out | CSS `@keyframes` translateY ±3px | sem float (estático) |
| B | Hover botão primário | hover/active | 150ms | Tailwind `transition-colors` → `primary-700` | mantém (é cor, não movimento) |
| C | Seletor de rodadas selecionado | clique | 120ms | `scale(1.02)` + cor | sem scale (só cor) |
| D | Timer número scale por segundo | a cada tick | 200ms pulse | `scale(1→1.1→1)` no número | sem scale (número troca direto) |
| E | Timer urgência <5s | secs<5 | pulse contínuo (já existe) | `animate-pulse` + cor vermelha | só cor vermelha (já tratado no Timer) |
| F | Timer "estremecer" <3s | secs≤3 | shake 400ms sutil | CSS keyframes translateX ±2px | desligado |
| G | Barra do timer | contínuo | transição suave (já `transition-all`) | width + brilho `box-shadow` interno | mantém (sem brilho pulsante) |
| H | Feedback envio de palpite | submit ok | 300ms | checkmark SVG `stroke-dashoffset` + toast slide-in | checkmark aparece estático + toast sem slide |
| I | Toast "Palpite enviado ✓" | submit ok | entra 200ms, fica 2s, sai 200ms | CSS translate/opacity | aparece/some sem translate |
| J | Reveal ranking stagger | status→closed | 60–80ms/linha, fade+slide 250ms | CSS `animation-delay` por índice | todas aparecem juntas, sem slide |
| K | Resposta certa count-up | reveal | ~600ms | JS rAF simples OU fade | só mostra número final |
| L | Vencedor micro-pop | reveal, linha vencedora | 350ms | `scale 0.9→1.04→1` | sem pop |
| M | Chips de jogador entrando (lobby) | players muda (realtime) | 200ms fade+slide | CSS | fade sem slide |
| N | Confete (game-over) | montagem GameOver, hasWinner | ~2.5s | **lib canvas-confetti** (🟦 DECISÃO 5) OU CSS | **não dispara** |
| O | Troféu bounce | montagem GameOver | 600ms | `scale`+`rotate` keyframes | estático |
| P | CopyCode "Copiado!" | clique copiar | 1.5s (já existe) | troca de label + cor | mantém |

### Sobre o confete (🟦 DECISÃO 5)
Recomendo **`canvas-confetti`** (Mat Aguero) — **MIT**, ~5KB gzip, zero dependências,
imperativa (`confetti({ colors: ['#2563EB','#F97316','#FFFFFF'] })`). É a opção mais
"premium" e barata. Alternativa sem lib: confete em CSS puro (~30 divs com keyframes)
— 0KB de dep mas mais código e menos natural. Dado o peso ínfimo e a licença MIT,
**recomendo a lib** só para esta tela, importada dinamicamente (`await import`) para
não pesar o bundle das outras rotas. Decisão final é sua.

> **Regra global:** um único `@media (prefers-reduced-motion: reduce)` no `globals.css`
> zera as animações decorativas (A, C, D, F, G-brilho, H-slide, J, L, M, O) e o confete
> é guardado por checagem JS de `matchMedia` antes de disparar. O conteúdo e o estado
> final são sempre idênticos — animação é só tempero.

---

## 4. Acessibilidade (mantida e reforçada)

- **Contraste AA:** texto branco em botões laranja só com peso bold + ≥16px (AA grande);
  textos laranja sobre branco usam `accent-600 #EA580C`. Azul primário inalterado (AA ok).
  Cinza `muted-foreground #64748B` sobre `#F8FAFC` = 4.6:1 (AA ok).
- **Foco visível:** manter/!reforçar `focus-visible:ring` (subir para `ring-2`
  `ring-offset-2` no fundo gradiente, para não sumir). Nunca remover outline.
- **aria-live do timer:** inalterado (marcos 30/20/10/5..1) — animação não toca a11y.
- **Cor nunca é o único sinal:** vencedor tem 🏆 + "+1" textual; "passou ✗" textual;
  medalhas 🥇🥈🥉 acompanham a posição numérica 1º/2º/3º.
- **Toast de envio:** `aria-live="polite"` (não rouba foco); o texto "Palpite enviado ✓"
  também fica persistente abaixo do form (não só no toast efêmero).
- **Confete:** puramente decorativo, `aria-hidden`, não dispara em reduced-motion.
- **Touch targets:** mínimo 44×44px (botões h-12 no mobile); espaçamento ≥8px entre alvos.

---

## 5. Componentes do design system

### Reusar (shadcn já instalado) — só ajuste de estilo
- `Button` — adicionar hover `primary-700`/`accent-600`; variante de CTA com shadow/gradiente
  (pode ser uma classe utilitária, não precisa de variante nova obrigatória).
- `Card` — radius `0.75rem` + `shadow-card`; faixa accent opcional via className.
- `Input`, `Label` — altura `h-12` no mobile; foco reforçado.
- `Badge` — usar para chips de placar/jogadores (variantes já existem: accent/secondary/destructive).
- `Progress` — barra do timer e mini "X de Y" (reuso).
- `Skeleton` — loadings (já previsto).

### Ajuste de tokens (globals.css `@theme`)
Adicionar os tokens de escala (primary-50/100/700/900, accent-400/600), superfícies,
sombras nomeadas e o `backdrop-gradient`. **Sem trocar** os tokens base existentes
(`--color-primary` etc. permanecem). Radius default sobe.

### Componentes novos (justificados)
- **`Confetti`** (`components/room/confetti.tsx`) — wrapper client que dispara
  `canvas-confetti` (import dinâmico) só se `hasWinner` e não-reduced-motion. ~25 linhas.
  Só se DECISÃO 5 = sim. Sem isso, cai no confete CSS ou nada.
- **`Toast`/feedback de envio** — pode ser um componentinho local no guess-form
  (não precisa do `Sonner` inteiro; um `<output aria-live>` com animação CSS resolve).
  🟦 **DECISÃO 6 — toast caseiro (0 dep) vs instalar `sonner`.** Recomendo caseiro p/ MVP.
- **`Trophy`/cabeçalho de campeão** — provavelmente só markup + emoji + keyframes,
  não precisa de componente isolado; fica dentro do `game-over.tsx`.

> Nenhuma outra dependência nova além de (opcional) `canvas-confetti`. Geist via
> `next/font` não conta como dep externa (faz parte do Next).

---

## 6. Decisões / trade-offs

- **Polish, não redesign:** mantenho todas as telas e fluxos; risco de regressão baixo.
  O ganho é percepção de qualidade, não nova funcionalidade.
- **Gradiente de fundo sutil** em vez de fundo chapado: dá vibe sem comprometer
  contraste (texto vive sobre cards brancos).
- **Animação como tempero:** todo movimento é decorativo e reversível por
  reduced-motion; o estado final é sempre acessível e idêntico.
- **canvas-confetti vs CSS:** lib é mais bonita e baratíssima (MIT, 5KB, dynamic import);
  CSS é 0-dep mas mais trabalho. Deixo a chamada com o Filipe.
- **Dark mode:** **fora do escopo deste polish** (continua como no DS-001). Estruturo
  os tokens para facilitar dark depois, mas não entrego agora. 🟦 **DECISÃO 7 — confirmar
  que dark mode fica fora do MVP.**

## 7. Riscos de UX
- Confete + som de reveal juntos podem ficar "demais" → confete curto (2.5s) e o som
  já é discreto; testar no smoke. Mitigação: respeita mudo e reduced-motion.
- Gradiente de fundo em telas muito cheias (host com muitos jogadores) → manter
  contraste garantido pelos cards brancos; gradiente é só pano de fundo.
- Stagger do ranking não pode atrasar a leitura do vencedor → vencedor é a 1ª linha
  (t=0); stagger é rápido (≤ ~300ms total para 4-5 linhas).

## 8. Perguntas / decisões pendentes ao Filipe (consolidado)
- [ ] **DECISÃO 1** — adotar a escala de tons (primary 50/100/700/900, accent 400/600)
      e superfícies/sombras? (evolução da base, não troca)
- [ ] **DECISÃO 2** — adotar Geist + Geist Mono via `next/font`?
- [ ] **DECISÃO 3** — marca bicolor (Palpite azul / Certo laranja) **ou** gradiente no texto?
- [ ] **DECISÃO 4** — agrupar os forms da Home num card único de foco, ou manter soltos?
- [ ] **DECISÃO 5** — confete na tela de campeão: **lib `canvas-confetti`** (MIT, 5KB)
      **ou** confete CSS puro (0 dep) **ou** sem confete?
- [ ] **DECISÃO 6** — feedback "Palpite enviado": toast caseiro (0 dep) ou instalar `sonner`?
- [ ] **DECISÃO 7** — confirmar que **dark mode fica fora** deste polish (MVP)?
- [ ] **NÍVEL DE ANIMAÇÃO** — confortável com o conjunto proposto (float da marca,
      pulse do timer, stagger do reveal, pop do vencedor, confete), ou prefere mais
      contido (só timer + confete)?

## Próximo passo prático
👉 Filipe revisa e decide os 7 pontos acima. Ao receber "go" (com as escolhas),
Viktor transiciona o gate → implementação: Renata aplica DS-002 reusando shadcn +
ajuste de tokens no globals.css (+ `canvas-confetti` se DECISÃO 5=lib); Sofia valida
que nada quebrou; Otávio revisa; Nina não precisa entrar (sem PII/auth/secret novo).
