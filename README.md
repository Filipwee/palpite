# Jogo do Palpite

Multiplayer de palpite numérico estilo "Preço Certo". O host cria uma sala,
jogadores entram com um código, respondem perguntas numéricas e ganham pontos
pelo palpite mais próximo **sem ultrapassar** a resposta correta.

> Migração do protótipo Replit para stack de produção. Especificação completa em [`SPEC.md`](./SPEC.md).

## Stack

- **Next.js 15** (App Router) + **TypeScript** (strict)
- **Tailwind CSS 4** + **shadcn/ui**
- **Supabase** (Postgres + Realtime + RLS) — banco e tempo real
- **Zod** para validação (client + server)
- **Server Actions** para mutações
- **Vercel** para deploy

## Pré-requisitos

- Node 20+
- npm
- Conta Supabase (para etapas 2+)

## Setup local

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env.local
# preencha NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY

# 3. Rodar em desenvolvimento
npm run dev
# abre http://localhost:3000
```

> No Windows (PowerShell), `cp` é alias de `Copy-Item` — funciona. Alternativa: `Copy-Item .env.example .env.local`.

## Scripts

| Script | O que faz |
|--------|-----------|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run start` | Roda o build de produção |
| `npm run lint` | ESLint (next/core-web-vitals + next/typescript) |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm run test` | Testes unit/component (Vitest) — _configurado na etapa de testes_ |
| `npm run e2e` | Testes end-to-end (Playwright) — _configurado na etapa de testes_ |
| `npm run db:types` | Gera tipos TS do schema Supabase — _etapa 2+_ |

## Estrutura

```
app/                 # App Router (layout, page, globals.css)
components/ui/        # componentes base shadcn/ui
lib/                 # utilitários (cn, supabase clients, scoring, validators)
.github/workflows/    # CI (typecheck + lint + build)
```

A estrutura completa (actions, supabase, telas) é introduzida nas próximas etapas.

## Deploy (Vercel)

App serverless na **Vercel** (região São Paulo, `gru1`) + **Supabase managed**
(Postgres + Realtime, também São Paulo). A co-localização (`vercel.json` →
`"regions": ["gru1"]`) minimiza a latência entre Server Actions e o banco.

### Variáveis de ambiente (Vercel → Project → Settings → Environment Variables)

Configure as **4** variáveis no ambiente **Production** (e Preview, se quiser):

| Variável | Tipo na Vercel | Observação |
|----------|----------------|------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Plain | URL do projeto Supabase (Settings → API) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Plain | chave **anon** (pública por design; sujeita à RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Sensitive** | bypassa RLS — **server-only**. **NUNCA** prefixar com `NEXT_PUBLIC_` (vazaria no bundle do client — risco Alto do TM-001) |
| `NEXT_PUBLIC_APP_URL` | Plain | URL pública final (ex.: `https://jogo-do-palpite.vercel.app`) |

> A `SUPABASE_SERVICE_ROLE_KEY` só é lida em `lib/supabase/server.ts` e em
> `actions/*` (Server Actions). Marque-a como **Sensitive** na Vercel para que o
> valor não seja exibido após salvo.

### Método recomendado — Vercel CLI (sem git)

Como o projeto ainda não é um repositório git, o caminho mais simples é o
deploy direto pela CLI a partir da máquina local:

```bash
# 1. Instalar/usar a CLI (npx evita instalação global)
npx vercel login          # autentica no navegador

# 2. Vincular a pasta a um projeto Vercel (cria .vercel/ — já no .gitignore)
npx vercel link

# 3. Configurar as variáveis no ambiente de produção
npx vercel env add NEXT_PUBLIC_SUPABASE_URL production
npx vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY production
npx vercel env add SUPABASE_SERVICE_ROLE_KEY production   # colar a service role (Sensitive)
npx vercel env add NEXT_PUBLIC_APP_URL production         # ex.: https://<projeto>.vercel.app

# 4. Deploy de PRODUÇÃO
npx vercel --prod
```

A Vercel detecta o Next.js automaticamente (sem `buildCommand` custom). Após o
primeiro deploy, ajuste `NEXT_PUBLIC_APP_URL` para o domínio final se ele mudar
e rode `npx vercel --prod` de novo.

### Método alternativo — conectar GitHub

Se preferir CI/CD por push: crie o repositório git, suba para o GitHub,
**Import Project** na Vercel apontando para o repo. Configure as mesmas 4
variáveis. Cada push em `main` vira deploy de produção; branches/PRs viram
Preview Deployments. O `vercel.json` (região `gru1`) é versionado e aplicado
automaticamente.

### Health check

`GET /api/health` → `200 { ok: true, ts }` (estático, sem segredos, sem tocar o
banco). Use para uptime monitor externo (ex.: UptimeRobot) ou checagem manual
pós-deploy.

### Rollback

A Vercel mantém todos os deployments anteriores imutáveis. Para reverter:

1. Vercel → Project → **Deployments**.
2. Escolha o último deployment saudável → menu **⋯** → **Promote to Production**
   (ou **Rollback**). O domínio passa a apontar para ele em segundos — sem rebuild.
3. CLI alternativa: `npx vercel rollback <deployment-url>`.

> Migrations do Supabase **não** são revertidas por rollback de app — o schema
> é compartilhado. As migrations 001–009 são aditivas/compatíveis com a versão
> anterior, então promover um deployment antigo é seguro. Mudança de schema
> destrutiva no futuro exige migration de reversão própria (ver `supabase/migrations/`).

### Checklist de go-live

- [ ] Build local verde: `npm run typecheck` → `npm run build` → `npm run test -- --run` (108 verdes).
- [ ] Supabase prod com migrations 001–009 aplicadas (✅ já aplicadas).
- [ ] RLS ON em todas as tabelas + GRANT de coluna escondendo respostas (✅ ADR-003 / TM-001).
- [ ] 4 variáveis configuradas na Vercel (`SUPABASE_SERVICE_ROLE_KEY` como **Sensitive**, sem `NEXT_PUBLIC_`).
- [ ] `vercel.json` com `regions: ["gru1"]` presente no deploy.
- [ ] `npx vercel --prod` concluído sem erro.
- [ ] `GET /api/health` retorna `200 { ok: true }` no domínio de produção.
- [ ] Smoke E2E em produção (2 abas): criar sala → entrar com código → rodada com timer → palpitar → early close → ranking → tela de campeão; conferir via DevTools que a resposta **não** trafega enquanto a rodada está `open`.
- [ ] `NEXT_PUBLIC_APP_URL` aponta para o domínio final.

## Convenções

- Idioma da UI: pt-BR
- `SUPABASE_SERVICE_ROLE_KEY` **nunca** em código client (sem prefixo `NEXT_PUBLIC_`)
- RLS habilitado em todas as tabelas antes de produção
- Identidade do jogador via cookie httpOnly (sem login)

## Roadmap por etapas

- [x] **Etapa 0** — Discovery (brief, threat model, decisões de stack)
- [x] **Etapa 1** — Setup + DX (scaffold, ESLint/Prettier, CI, placeholder)
- [ ] **Etapa 2** — Schema Supabase + RLS + migrations
- [ ] **Etapa 3** — Identidade anônima (cookie) + Server Actions
- [ ] **Etapa 4** — Telas (home, host, jogador)
- [ ] **Etapa 5** — Realtime
- [ ] **Etapa 6** — Scoring + ranking
- [ ] **Etapa 7** — Deploy (Vercel `gru1` + Supabase São Paulo, health check, rollback)
