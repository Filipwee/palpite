# Jogo do Palpite — Especificação de Reconstrução

> Migração do protótipo Replit (https://palpite-certo--filipemotta20.replit.app) para stack de produção.

## Contexto

Jogo multiplayer estilo Kahoot:

1. Um **host** cria uma sala e recebe um **código curto** (ex: `ABC123`).
2. **Jogadores** acessam o site, digitam o código + um nome, e entram na sala.
3. O host envia uma **pergunta** com uma resposta numérica correta (ex: "Quantos habitantes tem o Brasil?").
4. Cada jogador envia um **palpite** (número).
5. Quando o host encerra a rodada, o sistema revela todos os palpites e mostra o **ranking** acumulado. O vencedor da rodada é o palpite mais próximo **sem ultrapassar** a resposta correta (regra "Preço Certo" — ver "Regras de negócio críticas"), que ganha +1 ponto.
6. O host pode iniciar uma nova rodada na mesma sala mantendo o placar acumulado.

## Stack obrigatória

- **Next.js 15+ (App Router) + TypeScript** (strict mode)
- **Tailwind CSS** + **shadcn/ui** para UI
- **Supabase** para banco (Postgres) **e Realtime** (substitui WebSocket — funciona na Vercel porque é managed)
- **Zod** para validação de inputs (client e server)
- **Server Actions** para mutações; sem REST/tRPC para manter simples
- **Vercel** para deploy

Se algum ponto for ruim para o caso de uso, avisar antes de prosseguir com justificativa técnica — não trocar silenciosamente.

## Modelo de dados (Supabase)

```sql
rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,        -- 6 chars, A-Z0-9
  host_id text not null,            -- id anônimo do host (cookie)
  status text not null default 'lobby', -- lobby | question | reveal | finished
  created_at timestamptz default now()
)

players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references rooms(id) on delete cascade,
  name text not null,
  client_id text not null,          -- id anônimo do jogador (cookie)
  score int not null default 0,
  joined_at timestamptz default now(),
  unique(room_id, client_id)
)

rounds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references rooms(id) on delete cascade,
  question text not null,
  correct_answer numeric not null,
  status text not null default 'open', -- open | closed
  created_at timestamptz default now()
)

guesses (
  id uuid primary key default gen_random_uuid(),
  round_id uuid references rounds(id) on delete cascade,
  player_id uuid references players(id) on delete cascade,
  value numeric not null,
  submitted_at timestamptz default now(),
  unique(round_id, player_id)
)
```

Habilitar **Row Level Security** com policies que permitam:
- Leitura pública de `rooms`, `players`, `rounds` (para mostrar ranking)
- `guesses`: leitura só após `rounds.status = 'closed'` (anti-cheating)

Realtime: assinar mudanças em `rooms`, `rounds` e `guesses` filtrando por `room_id`.

## Telas

1. **`/`** — Home: dois CTAs — "Criar sala" e "Entrar com código"
2. **`/sala/[code]/host`** — Painel do host: cria pergunta, vê quem entrou, encerra rodada, vê ranking, inicia próxima
3. **`/sala/[code]`** — Tela do jogador: entra com nome, vê pergunta, envia palpite, vê ranking quando rodada encerra

## Regras de negócio críticas

- Código da sala: 6 caracteres maiúsculos alfanuméricos, sem ambíguos (sem `0`, `O`, `1`, `I`)
- Um jogador só pode submeter **um palpite por rodada**; segundo envio sobrescreve se a rodada ainda está `open`
- **Pontuação estilo "Preço Certo" (regra oficial — substitui a antiga 100/80/60/20):** ao fechar a rodada, considerar **apenas** os palpites com `guess <= correct_answer` (não ultrapassaram). Entre esses, vence o de **maior** `guess` (mais próximo sem passar). O vencedor ganha **+1 ponto fixo**; os demais ganham 0. Há **um único vencedor por rodada**. Empate exato no guess vencedor → vence quem enviou primeiro (menor `submitted_at`). Se **todos** ultrapassarem (nenhum `guess <= correct_answer`), **ninguém pontua**. Lógica isolada em `lib/scoring.ts`.
- Identidade do jogador via cookie `httpOnly` com UUID — sem login
- Validar tudo no servidor (Server Actions + Zod), nunca confiar no client

## Estrutura de pastas esperada

```
app/
  page.tsx
  sala/
    [code]/
      page.tsx
      host/
        page.tsx
  api/                 # apenas se estritamente necessário
components/
  ui/                  # shadcn
  room/
    guess-form.tsx
    ranking.tsx
    question-display.tsx
lib/
  supabase/
    client.ts          # browser
    server.ts          # server components + actions
  scoring.ts
  validators.ts        # schemas Zod
  room-code.ts         # geração de código
actions/
  create-room.ts
  join-room.ts
  start-round.ts
  submit-guess.ts
  close-round.ts
types/
  db.ts                # tipos gerados do Supabase
```

## Configuração / DX

- `.env.example` com todas as variáveis (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`)
- README com: setup local, criar projeto Supabase, rodar migrations, deploy Vercel
- Migrations SQL versionadas em `supabase/migrations/`
- Script `npm run db:types` para gerar tipos TS do schema
- ESLint + Prettier configurados, `tsc --noEmit` sem erros
- `package.json` com scripts limpos: `dev`, `build`, `lint`, `typecheck`

## Critérios de aceitação

1. Host cria sala e recebe código de 6 chars
2. Dois jogadores entram em abas diferentes com o mesmo código
3. Host envia pergunta — aparece em tempo real para ambos
4. Cada jogador envia palpite — host vê contador de "X de Y enviaram"
5. Host encerra rodada — ranking aparece para todos com pontuação correta
6. Host inicia nova rodada — placar acumula
7. Fechar e reabrir aba do jogador mantém identidade (cookie)
8. Build de produção (`npm run build`) sem warnings
9. Deploy na Vercel funcionando com Supabase

## Plano de execução

Antes de escrever código, apresentar plano em etapas (setup → schema → auth anônima → telas → realtime → polish). Aprovação etapa por etapa. Para cada etapa, mostrar os arquivos que serão criados/modificados antes de implementar.

## Restrições explícitas

- **Não** usar WebSocket cru (`ws`, `socket.io`) — não funciona em Vercel serverless
- **Não** usar `localStorage` para identidade — usar cookie httpOnly
- **Não** criar páginas/features além das especificadas sem perguntar
- **Não** instalar dependências além das necessárias para a stack acima
