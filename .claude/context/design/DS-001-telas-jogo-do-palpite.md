# DS-001: Telas do Jogo do Palpite (Home, Jogador, Host) + timer e som
Data: 2026-06-09
Status: APROVADO pelo Filipe (2026-06-09) com ajustes — ver "Decisões aprovadas" abaixo

## Decisões aprovadas pelo Filipe (2026-06-09) — sobrescrevem o rascunho
- **Paleta: AZUL + LARANJA** (não roxo/amarelo). Primária/marca/botões **azul `#2563EB`**;
  CTA de palpite e destaque de vencedor **laranja `#F97316`**. Sucesso `#16A34A`,
  urgência `#DC2626`, fundo `#F8FAFC`. Onde o texto abaixo disser "roxo", ler azul;
  "amarelo buzzer", ler laranja.
- **Timer <5s**: manter **cor vermelha + pulso + tique sonoro por segundo** (os três).
- **Som**: Web Audio API sintético (sem assets), **ligado por padrão** (primeiro som só após gesto).
Autor: Helena (designer)
Brief de referência: PB-001 (MVP) + PB-002 (timer + som)
ADR relacionado: ADR-001 (realtime), ADR-002 (timer)

## Objetivo de UX
Que qualquer pessoa, do celular, entre numa sala em < 15s (sem cadastro), entenda
em 1 olhada quanto tempo resta para palpitar, e sinta o jogo "responder" (som +
animação do timer). Sucesso de UX: jogador completa "entrar → palpitar" em ≤ 3
toques; host inicia rodada em ≤ 2 toques.

## Persona em uso (de PB-001)
- **Jogador** no celular, ambiente social/sala de aula, pouca paciência, quer ação rápida.
- **Host** geralmente em tela maior (notebook/TV), conduzindo o grupo.

## Identidade visual proposta (jogo casual, pt-BR, divertido)
- **Tom**: alegre, lúdico, alto contraste, "game-show". Sem ser infantil.
- **Paleta** (sugestão — Filipe aprova/ajusta):
  - Primária **Roxo festivo** `#7C3AED` (violet-600) — botões primários, marca.
  - Acento **Amarelo "buzzer"** `#FACC15` (yellow-400) — destaque, vencedor, CTA de palpite.
  - Sucesso `#16A34A` (green-600) · Erro/urgência `#DC2626` (red-600) · Neutros slate.
  - Fundo claro `#F8FAFC` (slate-50); dark mode fica para depois (fora do escopo MVP).
- **Tipografia**: a do stack (Geist/Inter já no Next). Números grandes e bold no timer e no ranking.
- **Microinterações**: timer pulsa nos últimos 5s; vencedor entra com leve "pop". Tudo respeitando `prefers-reduced-motion`.
- **Logo/nome**: "Palpite Certo" no topo, emoji 🎯 como mascote leve.

## Fluxo do usuário (resumo)
1. **Home `/`** → "Criar sala" (vira host) ou "Entrar com código" (vira jogador).
2. **Jogador `/sala/[code]`**: digita nome → entra → vê pergunta + timer → palpita → "aguardando" → ranking no reveal → próxima rodada repete.
3. **Host `/sala/[code]/host`**: lê código p/ compartilhar → escreve pergunta+resposta → inicia → vê "X de Y enviaram" + timer → encerra (ou auto-close aos 0s) → ranking → "Nova rodada".

---

## TELA 1 — Home `/`

### Estado padrão
```
┌───────────────────────────────────────┐
│            🎯 Palpite Certo            │
│     Adivinhe o número. Sem passar!     │
│                                        │
│   ┌────────────────────────────────┐  │
│   │      ➕  Criar sala             │  │  ← Button primária (roxo), grande
│   └────────────────────────────────┘  │
│                                        │
│   ── ou entre com um código ──         │
│                                        │
│   ┌──────────────┐ ┌────────────────┐  │
│   │  C Ó D I G O │ │  Entrar →      │  │  ← Input (uppercase, 6) + Button outline
│   └──────────────┘ └────────────────┘  │
│                                        │
│                              🔊 (mudo) │  ← toggle de som (canto, persistente)
└───────────────────────────────────────┘
```
- **Vazio**: é o próprio estado padrão (nada a listar).
- **Loading**: ao clicar "Criar sala", botão vira spinner + "Criando…" (disabled).
- **Erro**: código inexistente/ inválido → `FormMessage` vermelho sob o input ("Sala não encontrada" / "Código inválido"); não navega.
- **Sucesso**: "Criar sala" → navega para `/sala/[code]/host`; "Entrar" → `/sala/[code]`.

---

## TELA 2 — Jogador `/sala/[code]`

### 2a. Entrar com nome (antes de ter player)
```
┌───────────────────────────────────────┐
│  Sala  A B C 2 3 4            🔊       │
│                                        │
│         Como você se chama?            │
│   ┌────────────────────────────────┐  │
│   │  Seu nome                      │  │  ← Input (autofocus)
│   └────────────────────────────────┘  │
│   ┌────────────────────────────────┐  │
│   │           Entrar 🎮             │  │  ← Button primária
│   └────────────────────────────────┘  │
└───────────────────────────────────────┘
```

### 2b. Rodada aberta — palpitando (happy path)
```
┌───────────────────────────────────────┐
│  Sala A B C 2 3 4   • Você: João  🔊  │
│                                        │
│   ⏱  ▓▓▓▓▓▓▓▓▓▓▓▓░░░░   18s            │  ← timer: barra + número (derivado de ends_at)
│                                        │
│   Pergunta:                            │
│   ┌────────────────────────────────┐  │
│   │ Quantos habitantes tem o       │  │  ← Card pergunta (grande, legível)
│   │ Brasil? (em milhões)           │  │
│   └────────────────────────────────┘  │
│                                        │
│   Seu palpite:                         │
│   ┌──────────────┐ ┌────────────────┐  │
│   │   2 0 3      │ │  Enviar 🎯      │  │  ← Input numérico + Button (amarelo buzzer)
│   └──────────────┘ └────────────────┘  │
│   Dica: vence o mais próximo SEM passar│  ← microcopy (regra D4 contraintuitiva)
└───────────────────────────────────────┘
```
- Reenvio permitido enquanto open: botão vira "Atualizar palpite"; mostra "Seu palpite: 203 ✓".
- **Últimos 5s**: barra fica vermelha, número pulsa, (se som on) tique suave.

### 2c. Palpite enviado, aguardando fechar
```
│   ⏱  ▓▓▓░░░░░░░  6s                    │
│   ✓ Palpite enviado: 203               │
│   Aguardando os outros jogadores…      │  ← Skeleton/spinner suave
│   (você ainda pode mudar até o tempo acabar) │
```

### 2d. Reveal — ranking
```
┌───────────────────────────────────────┐
│  Resultado da rodada      🔊           │
│  Resposta certa: 203 milhões           │
│                                        │
│   🏆 1º  João      203   +1  (você!)   │  ← vencedor destacado (amarelo/pop)
│      2º  Ana       190                  │
│      3º  Bia       210  (passou ✗)     │  ← quem passou marcado
│                                        │
│   Placar acumulado:                    │
│   João 3 · Ana 2 · Bia 1               │
│                                        │
│   Aguardando o host iniciar a próxima… │
└───────────────────────────────────────┘
```

### 4 estados (Tela Jogador)
- **Vazio** (sala em lobby, sem rodada): "Aguardando o host lançar a primeira pergunta…" + nome do jogador confirmado.
- **Loading**: Skeleton do Card de pergunta + barra de timer cinza enquanto `getRoomState` resolve.
- **Erro**: sala não encontrada → tela cheia "Sala não existe" + botão "Voltar à home". Falha de envio de palpite → `FormMessage` "Não foi possível enviar. Tente de novo." Palpite após prazo → "Tempo esgotado ⏱" (erro `roundExpired` do ADR-002).
- **Sucesso**: ver 2b/2c/2d.

---

## TELA 3 — Host `/sala/[code]/host`

### 3a. Lobby / criar pergunta
```
┌─────────────────────────────────────────────┐
│  Painel do Host        Sala A B C 2 3 4  🔊 │
│  Compartilhe o código ↑  ( [Copiar] )       │
│                                             │
│  Jogadores (3):  João · Ana · Bia           │  ← lista atualiza (realtime Etapa 6)
│                                             │
│  Nova pergunta:                             │
│  ┌───────────────────────────────────────┐ │
│  │ Quantos habitantes tem o Brasil?      │ │  ← Input pergunta
│  └───────────────────────────────────────┘ │
│  Resposta correta (número):                 │
│  ┌──────────────┐                           │
│  │   2 0 3      │                           │  ← Input numérico (só host vê)
│  └──────────────┘                           │
│  Duração: 30s (fixo)                        │  ← informativo (config futura)
│  ┌───────────────────────────────────────┐ │
│  │        ▶  Iniciar rodada (30s)         │ │  ← Button primária
│  └───────────────────────────────────────┘ │
└─────────────────────────────────────────────┘
```

### 3b. Rodada em andamento
```
┌─────────────────────────────────────────────┐
│  ⏱ ▓▓▓▓▓▓▓░░░░  14s        Sala ABC234  🔊 │
│  Pergunta: Quantos habitantes… (203)        │  ← host vê a resposta
│                                             │
│  Enviaram:  ▮▮▮▯▯   3 de 5                   │  ← contador (guessCount/players)
│  João ✓  Ana ✓  Bia ✓  Léo …  Zé …          │
│                                             │
│  ┌───────────────────────────────────────┐ │
│  │        ⏹  Encerrar agora               │ │  ← fecha manual (close-round)
│  └───────────────────────────────────────┘ │
│  A rodada fecha sozinha aos 0s.             │  ← microcopy auto-close (D6)
└─────────────────────────────────────────────┘
```

### 3c. Reveal (host)
```
┌─────────────────────────────────────────────┐
│  Resultado · Resposta: 203                  │
│  🏆 João 203 (+1)  ·  Ana 190  ·  Bia 210✗  │
│  Placar: João 3 · Ana 2 · Bia 1             │
│  ┌───────────────────────────────────────┐ │
│  │     ▶  Nova rodada                     │ │
│  └───────────────────────────────────────┘ │
└─────────────────────────────────────────────┘
```

### 4 estados (Tela Host)
- **Vazio**: lobby sem jogadores → "Aguardando jogadores entrarem com o código ABC234".
- **Loading**: "Iniciar rodada" → spinner; lista de jogadores com Skeleton enquanto carrega.
- **Erro**: não-host (cookie ≠ host_id) → "Você não é o host desta sala" + voltar. Falha ao iniciar → `FormMessage`.
- **Sucesso**: 3b/3c.

---

## Timer — apresentação visual e estados
- **Forma escolhida**: **barra de progresso horizontal + número grande ao lado**.
  Justificativa: barra dá leitura periférica instantânea (encolhe), número dá
  precisão; mais simples/responsivo que anel SVG no mobile. (Anel circular fica
  como evolução opcional pós-MVP.)
- **Derivação**: `remaining = ceil((new Date(ends_at) - Date.now())/1000)`, clamp [0, dur] (ADR-002 §3). Atualiza a cada 250–500ms via `setInterval`/`requestAnimationFrame`.
- **Estados de urgência**:
  - `> 10s`: barra roxa.
  - `5–10s`: barra amarela.
  - `< 5s`: barra vermelha, número pulsa (escala 1.0↔1.15), tique sonoro por segundo (se som on).
  - `0s`: barra zerada, "Tempo!", dispara fechamento (host) — ver ADR-002.
- **Acessibilidade**:
  - `role="timer"` + `aria-live="polite"` no número, atualizando em marcos (30, 20, 10, 5, 4, 3, 2, 1) — **não** a cada segundo para não floodar o leitor de tela.
  - Cor nunca é o único sinal: o número textual sempre presente (daltonismo).
  - `prefers-reduced-motion`: sem pulso/animação; só a cor e o número mudam.

## Som — onde entra e como implementar
### Onde tocam os sons (4 efeitos)
1. **Clique** (`click`): em botões de ação primária (Criar sala, Entrar, Iniciar, Nova rodada). Curto/seco.
2. **Envio de palpite** (`submit`): confirmação ao gravar palpite com sucesso. Tom ascendente curto.
3. **Tique final** (`tick`): 1 bip suave por segundo nos últimos 5s (jogador e host). Opcional — pode incomodar; **recomendo manter mas discreto** (e respeita mudo).
4. **Reveal** (`reveal`): fanfarra curtinha ao revelar o ranking. Vencedor "você" → variação mais alegre.

### Implementação recomendada: **Web Audio API com tons sintéticos** (sem arquivos)
Recomendo Web Audio sobre assets de áudio. Justificativa:
- **Peso**: 0 KB de assets — tons gerados por `OscillatorNode`/`GainNode` em runtime. Nada para baixar, nada no bundle, nada no Vercel.
- **Licença**: sem dependência de bibliotecas de som nem de samples de terceiros (zero risco de licenciamento).
- **DX**: um helper `lib/sound.ts` (~40 linhas) com `playClick()/playSubmit()/playTick()/playReveal()`, cada um uma sequência curta de tons. Fácil ajustar timbre/duração.
- **Autoplay**: o `AudioContext` só é criado/retomado após o **primeiro gesto** do usuário (clique em "Criar sala"/"Entrar") — respeita a política do browser (PB-002 #13).
- **Contra** (aceito): tons sintéticos soam "retrô/8-bit", não produção de estúdio. Para um jogo casual, isso até combina com a identidade "game-show". Se Filipe quiser sons "premium", trocar por assets `.mp3`/`.ogg` curtos depois é localizado (mesma interface de `lib/sound.ts`).

### Toggle de mudo
- Ícone 🔊/🔇 fixo no canto superior direito de **todas** as telas (componente `SoundToggle`).
- Estado persistido em **`localStorage`** (`palpite_muted`) — preferência de UI, não identidade; localStorage é aceitável aqui (a restrição do SPEC é só para *identidade*, que segue em cookie). Padrão: **som LIGADO**, mas o primeiro som só toca após gesto.
- `aria-pressed` no botão; `aria-label` "Ativar som"/"Silenciar".

## Componentes do design system
Reusa shadcn já instalados (`button`, `input`, `label`, `card`) + a instalar (leves):
- `Progress` (shadcn) — barra do timer.
- `Badge` — "✓ enviou", "passou ✗", "+1".
- `Skeleton` — loadings.
- (opcional) `Sonner`/toast — feedback de erro de envio; ou só `FormMessage` inline (preferível p/ MVP, menos dep).

### Componentes novos (justificados)
- **`Timer`** (`components/room/timer.tsx`): não há equivalente shadcn que derive de `ends_at` + urgência + a11y. Composição: `Progress` + número + lógica de contagem. Justifica-se por encapsular a regra de cor/urgência/aria.
- **`SoundToggle`** (`components/room/sound-toggle.tsx`): Button ghost + ícone + persistência. Pequeno, reutilizado em 3 telas.
- **`Ranking`** (`components/room/ranking.tsx`), **`GuessForm`**, **`QuestionDisplay`** — já previstos no SPEC.

## Decisões de design (trade-offs)
- Barra > anel no timer: simplicidade/mobile (anel = evolução).
- Web Audio > assets: peso/licença/DX (assets = evolução se quiser som premium).
- localStorage para mudo (não cookie): é preferência de UI, não identidade.

## Riscos de UX
- Tique por segundo pode irritar → discreto + respeita mudo + (opção futura) desligar só o tique.
- Regra "sem passar" confunde → microcopy fixa "vence o mais próximo SEM passar" + marca "passou ✗" no reveal.
- Sem realtime na Etapa 5: jogador pode não ver o reveal na hora → mostrar "Aguardando…" e atualizar na próxima leitura; convergência total na Etapa 6.

## Perguntas pendentes (ao Filipe)
- [ ] Aprova a paleta (roxo + amarelo buzzer)? Ou prefere outra vibe?
- [ ] Mantém o **tique por segundo** nos últimos 5s, ou só muda cor/pulso sem som?
- [ ] OK com **Web Audio sintético** no MVP (vs. sons gravados)?
- [ ] Som **ligado por padrão** (com primeiro som só após gesto) está bom?

## Próximo passo prático
👉 Filipe aprova DS-001 (visual + som + timer). Na Etapa 5b: Renata implementa as 3 telas reusando shadcn + `Timer`/`SoundToggle`; Lucas faz os ajustes do ADR-002; Sofia testa; Otávio revisa.
