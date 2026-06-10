# Build Reference — Next.js + pnpm/npm

🪶 LIDO SOB DEMANDA por Max.

## Comandos (multiplataforma)

```bash
# Verificar toolchain
node --version          # >= 20.x
npm --version           # ou pnpm --version (recomendado)

# Instalar dependências
npm install
# ou: pnpm install

# Type-check (CI sem emitir)
npm run typecheck       # tsc --noEmit

# Lint
npm run lint            # next lint

# Format
npm run format          # prettier --write .

# Rodar testes unit/component
npm run test -- --run

# Cobertura
npm run test:coverage

# E2E
npm run e2e

# Build produção
npm run build           # next build

# Rodar dev
npm run dev             # next dev --turbopack

# Iniciar build de produção localmente
npm run start
```

## `package.json` — scripts mínimos

```json
{
  "scripts": {
    "dev": "next dev --turbopack",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "typecheck": "tsc --noEmit",
    "format": "prettier --write .",
    "test": "vitest",
    "test:coverage": "vitest run --coverage",
    "e2e": "playwright test",
    "db:types": "supabase gen types typescript --linked > types/db.ts"
  }
}
```

## Classificação de erros de build

| Mensagem | Causa | Quem corrige |
|----------|-------|-------------|
| `Module not found: Can't resolve '@/...'` | Alias TS não configurado ou path errado | Renata/Lucas |
| `Type error: Property 'X' does not exist on type 'Y'` | Tipo do DB desatualizado | Lucas (rodar `db:types`) |
| `Error: Cookies can only be modified in a Server Action or Route Handler` | `cookies().set()` em RSC | Lucas (mover para action) |
| `Hydration failed because the initial UI does not match` | Diferença SSR ↔ CSR (date, random, locale) | Renata |
| `Cannot read properties of undefined (reading 'cookies')` | `cookies()` sem `await` em Next 15 | Lucas |
| `process.env.X is undefined` | Falta `.env.local` ou nome errado | Max/usuário |
| `Maximum call stack size exceeded` no build | Loop de import / componente recursivo | Renata |
| `Failed to compile. Server Components render error` | Throw em RSC sem `error.tsx` | Renata (adicionar error boundary) |

## Classificação de erros de teste

| Padrão | Diagnóstico | Quem corrige |
|--------|------------|-------------|
| `ReferenceError: window is not defined` em unit | Test rodando em `node`, código toca DOM | Sofia (mudar `environment` ou mover lógica) |
| `Cannot find module 'next/headers'` | Mock faltando para Server Action test | Sofia |
| `not wrapped in act(...)` | Setter de state após teste terminar | Sofia (aguardar transition) |
| Playwright `timeout exceeded waiting for selector` | Realtime não chegou / seletor errado | Sofia/Renata |
| `Error: ENOTFOUND db.supabase.co` em CI | E2E sem env de staging configurada | Max |

## Problemas comuns no ambiente

| Problema | Solução |
|---------|---------|
| Build local ok, build Vercel falha | Vercel usa Node 20 default — checar `engines` em package.json |
| `Module not found` só em Linux/Vercel | Case-sensitive: `Header.tsx` ≠ `header.tsx` no FS Linux |
| Turbopack quebra com lib X | Cair pra webpack: `next dev` sem flag, ou reportar issue |
| `.env.local` ignorado pelo Vercel | `.env.local` é só dev; produção configura via dashboard Vercel |
| `SUPABASE_SERVICE_ROLE_KEY` no client | Var sem `NEXT_PUBLIC_` — checar import chain |

## CI — workflow GitHub Actions

```yaml
name: ci
on: [push, pull_request]
jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: "20", cache: "npm" }
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run test -- --run
      - run: npm run build
        env:
          NEXT_PUBLIC_SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ secrets.SUPABASE_ANON_KEY }}
```

E2E separado em workflow próprio que roda contra staging.

## Deploy Vercel — checklist pré-prod (responsabilidade de Téo)

1. Projeto conectado ao repositório
2. Env vars configuradas (Production + Preview):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (somente se necessário; nunca com prefixo `NEXT_PUBLIC_`)
3. Build command: `next build` (default)
4. Output: `.next/` (default)
5. Node 20.x explícito em `package.json` → `engines`
6. Domínio configurado + SSL (Vercel cuida)
7. Supabase: URL do projeto Vercel adicionado em "Site URL" e "Redirect URLs"

## Formato do relatório de build (Max usa em toda execução)

```markdown
## Build Report
Data: YYYY-MM-DD HH:MM
Comando: `<comando exato>`

### Resultado
✅ PASSOU | ❌ FALHOU

### Erros encontrados (se houver)
1. **Arquivo**: `<caminho>:<linha>`
   **Erro**: `<mensagem>`
   **Diagnóstico**: <interpretação>
   **Ação**: <quem corrige + o quê>

### Testes
- Unit: X total | Y passou | Z falhou
- E2E: A total | B passou | C falhou
- Cobertura: X%

### Bundle (next build)
- First Load JS shared: <kB>
- Maior rota: <rota> (<kB>)

### Próximo passo
<frase clara>
```
