# Arquitetura do Projeto — Jogo do Palpite
Atualizado: 2026-06-09 (sketch inicial — Iris mantém)

## Stack ativo

Definido em `.claude/project-profile.md → active_stacks`: **`nextjs`**.
Ver `.claude/stacks/nextjs/README.md` para versões e libs canônicas.

## Estilo arquitetural

**Monolito Next.js full-stack** com persistência e realtime via Supabase. Não há
microsserviços, fila, worker. Server Actions substituem camada de API REST interna.

```
[ Browser ]
   │
   ├── HTTP/HTML (SSR/RSC) ────────────► [ Next.js (Vercel Functions) ]
   │                                              │
   ├── Server Action invocation ──────────────────┤
   │                                              │
   │                                              ▼
   │                                       [ Supabase ]
   │                                       ├── Postgres
   │                                       ├── Auth (anonymous)
   │                                       └── Realtime (postgres_changes)
   │
   └── WSS direto (apenas Realtime) ─────► [ Supabase Realtime ]
```

Pontos-chave:
- Browser fala WSS direto com Supabase Realtime (não passa por Vercel) → resolve a limitação de WebSocket na Vercel
- Toda mutação passa por Server Action (validação Zod + auth) — RLS é a segunda barreira
- Nenhuma chave service-role atravessa para o client

## Componentes (após walking skeleton)

```
app/
├── page.tsx                       # home: "Criar sala" / "Entrar com código"
├── sala/[code]/
│   ├── page.tsx                   # jogador: pergunta + palpite + ranking
│   ├── host/page.tsx              # host: criar pergunta, encerrar, placar
│   ├── layout.tsx
│   ├── loading.tsx
│   └── error.tsx
actions/
├── create-room.ts
├── join-room.ts
├── start-round.ts
├── submit-guess.ts
└── close-round.ts
lib/
├── supabase/{server,client}.ts
├── validators/
├── scoring.ts                     # pontuação por proximidade
└── room-code.ts                   # gerador código 6 chars
components/
├── ui/                            # shadcn
└── room/
    ├── guess-form.tsx             # client island
    ├── ranking.tsx                # server component
    ├── question-display.tsx
    └── use-room-channel.ts        # hook realtime
supabase/migrations/
└── 0001_init_schema.sql
```

## Decisões registradas (ADRs)

- **ADR-001** — Estratégia de realtime (Supabase Realtime, não WebSocket cru). Status: aceito.
- ADR-000 sketch arquitetural pendente (Sergio entrega no Discovery)

## Integrações externas

- **Supabase** — Postgres + Auth + Realtime. Diana fará auditoria de integração antes do go-live (`.claude/context/integrations/`).
- **Vercel** — hosting. Tratado como plataforma, não como integração de domínio.

## Padrões transversais

- **Erro/exceção**: Server Action retorna `{ ok, data | error }`; lógica pura usa `DomainError`; `error.tsx` por rota crítica
- **Persistência**: Postgres via Supabase JS client; sem ORM próprio; migrations versionadas em SQL puro
- **Auth**: Supabase `signInAnonymously` + cookie httpOnly via `@supabase/ssr`; `auth.uid()` direciona RLS
- **Logging estruturado**: `console.log(JSON.stringify({...}))` em prod; sem lib externa por ora — revisitar quando volume aumentar
- **Testes**: Vitest (unit/component) + Playwright (e2e). Cobertura mínima em `stacks/nextjs/test-skeletons.md`
- **Realtime**: canal `room:<room_id>` no client + `router.refresh()` em `postgres_changes` → re-roda RSCs com dados frescos
- **Cache**: rotas de sala marcadas `dynamic = "force-dynamic"`; resto deixar default

## Modelo de dados (rascunho — Sergio formaliza em ADR-002)

```
rooms      (id, code unique, host_id, status, created_at)
players    (id, room_id, name, client_id, score, joined_at; unique room_id+client_id)
rounds     (id, room_id, question, correct_answer, status, created_at)
guesses    (id, round_id, player_id, value, submitted_at; unique round_id+player_id)
```

RLS detalhada na migration; resumo:
- `rooms`, `players`, `rounds` legíveis publicamente (necessário pro ranking)
- `guesses` lê só quando `rounds.status = 'closed'` (anti-cheat)
- `guesses` insere só `player_id = auth.uid()`

## Próximo passo

1. Sergio entrega ADR-000 (sketch) + ADR-002 (schema/RLS)
2. Bruno scaffolda walking skeleton seguindo `stacks/nextjs/scaffold-reference.md`
3. Sofia rascunha smoke test E2E
4. Iris atualiza este arquivo após cada ADR
