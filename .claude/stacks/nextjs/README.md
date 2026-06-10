# Stack `nextjs`

🪶 Stack para apps web full-stack com Next.js 15+ (App Router) + Supabase.

## Linguagem / Framework

- **Linguagem**: TypeScript 5+ (strict mode + `noUncheckedIndexedAccess`)
- **Framework**: Next.js 15+ (App Router obrigatório — não usar Pages Router em código novo)
- **Runtime**: Node 20+ (Vercel default)
- **Server**: React Server Components + Server Actions (default); Route Handlers só quando justificado
- **Backend-as-a-Service**: Supabase (Postgres + Auth + Realtime + Storage)
- **ORM/Cliente DB**: `@supabase/supabase-js` + `@supabase/ssr` (NUNCA `@supabase/auth-helpers` — deprecated)
- **Validação**: Zod (server + client compartilhado em `lib/validators/`)
- **Styling**: Tailwind CSS 4+ + shadcn/ui (Radix primitives)
- **Test**: Vitest (unit) + Playwright (e2e). React Testing Library para componentes client
- **Lint/Format**: ESLint (`eslint-config-next` flat) + Prettier + `prettier-plugin-tailwindcss`
- **Forms**: React Hook Form + `@hookform/resolvers/zod`
- **Deploy alvo**: Vercel (default); fallback Fly.io/Railway se houver workload long-running

## Quando usar

- App web com necessidade de SSR/SSG/ISR
- Full-stack monolítico simples (Server Actions evitam camada de API)
- Integração nativa com Vercel (preview deploys, edge cache, Analytics)
- Realtime via Supabase ou outro managed (Pusher/Ably) — Vercel **não** suporta WebSocket persistente
- Time confortável com modelo Server-first do App Router

## Quando NÃO usar (alternativa)

- SPA pura sem SSR → use `typescript-react` (Vite) — bundle menor, build mais simples
- Backend pesado com regras de domínio complexas → use `node-typescript` ou `java-spring` + frontend separado em `typescript-react`
- WebSocket persistente bidirecional crítico (chat de alta vazão, jogos em tempo real com state sync por tick) → o stack roda na Vercel só com managed realtime; para WS cru migrar deploy para Fly.io/Railway
- CLI / library → `node-typescript`

## Composição com outros stacks

Este stack é **autocontido** (front + back no mesmo repo). Não compõe lateralmente com outros stacks no mesmo projeto a menos que haja microserviço separado.
