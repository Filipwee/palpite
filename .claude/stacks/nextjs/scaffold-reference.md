# Scaffold Reference — Next.js + Supabase

🪶 LIDO SOB DEMANDA por Bruno (scaffolder).

## Estrutura padrão

```
.
├── app/
│   ├── layout.tsx              # root layout (html/body)
│   ├── page.tsx                # home
│   ├── globals.css             # tailwind directives
│   ├── (rotas-da-feature)/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── loading.tsx
│   │   └── error.tsx
│   └── api/
│       └── (somente quando justificado)/
│           └── route.ts
├── components/
│   ├── ui/                     # shadcn/ui (gerado por CLI)
│   └── <feature>/              # componentes da feature
├── actions/                    # Server Actions ("use server")
│   └── <verbo>.ts
├── lib/
│   ├── supabase/
│   │   ├── server.ts
│   │   └── client.ts
│   ├── validators/             # schemas Zod compartilhados
│   ├── errors.ts
│   └── <utilitário-de-domínio>.ts
├── types/
│   └── db.ts                   # gerado por supabase CLI
├── supabase/
│   └── migrations/             # SQL versionado
├── public/
├── tests/
│   ├── setup.ts
│   ├── factories/
│   ├── lib/
│   ├── actions/
│   └── components/
├── e2e/
├── middleware.ts               # refresh de sessão Supabase
├── next.config.ts
├── tsconfig.json
├── tailwind.config.ts          # (Tailwind 4: opcional, prefere `@theme` em globals.css)
├── postcss.config.mjs
├── vitest.config.ts
├── playwright.config.ts
├── components.json             # config do shadcn/ui
├── .env.local                  # gitignored
├── .env.example                # versionado, sem valores
├── package.json
└── README.md
```

## Arquivos de configuração obrigatórios

- `next.config.ts` — pode começar vazio (`{}`); adicionar `experimental.serverActions.bodySizeLimit` se precisar
- `tsconfig.json` — conforme `language-rules.md`
- `tailwind.config.ts` ou `@theme` em `globals.css` (Tailwind 4)
- `postcss.config.mjs` — com `@tailwindcss/postcss`
- `eslint.config.mjs` — `next/core-web-vitals` + `next/typescript`
- `.prettierrc` + plugin tailwind
- `vitest.config.ts` — conforme `test-skeletons.md`
- `playwright.config.ts` — `baseURL` apontando para dev local ou staging
- `middleware.ts` — refresh de sessão Supabase
- `components.json` — config shadcn
- `.env.example` — listar TODAS as vars sem valor
- `.gitignore` — incluir `.env*.local`, `.next/`, `node_modules/`, `coverage/`, `test-results/`, `playwright-report/`, `.understand-anything/`

## Dependências base (mínimas — não infle)

| Dependência | Versão | Para quê |
|---|---|---|
| `next` | `^15.0.0` | framework |
| `react` | `^19.0.0` | runtime |
| `react-dom` | `^19.0.0` | runtime |
| `@supabase/supabase-js` | `^2.45.0` | cliente DB/auth/realtime |
| `@supabase/ssr` | `^0.5.0` | helpers SSR (server/browser clients) |
| `zod` | `^3.23.0` | validação |
| `react-hook-form` | `^7.53.0` | forms client |
| `@hookform/resolvers` | `^3.9.0` | bridge Zod ↔ RHF |
| `tailwindcss` | `^4.0.0` | styling |
| `clsx` | `^2.1.0` | conditional classes |
| `tailwind-merge` | `^2.5.0` | merge de classes (usado por shadcn) |
| `lucide-react` | `latest` | ícones (padrão shadcn) |

### devDependencies

| Dependência | Para quê |
|---|---|
| `typescript`, `@types/node`, `@types/react`, `@types/react-dom` | tipos |
| `eslint`, `eslint-config-next` | lint |
| `prettier`, `prettier-plugin-tailwindcss` | format |
| `vitest`, `@vitejs/plugin-react`, `jsdom` | unit/component |
| `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event` | RTL |
| `@playwright/test` | e2e |
| `supabase` | CLI (migrations, type gen) |
| `@tailwindcss/postcss`, `postcss` | build CSS |

Evitar adicionar: `axios` (use `fetch`), Redux/Zustand sem necessidade real, `lodash` (use built-ins ES), Day.js/Moment (use `Intl.DateTimeFormat` ou `date-fns` se realmente precisar).

## Runtime vs dev

- `dependencies` — qualquer coisa importada em código que roda em produção (inclui types client/server)
- `devDependencies` — toolchain de build/test/lint
- Tipos do `@types/*` em `devDependencies`, **exceto** os do Next/React/Supabase que já vêm embutidos

## Encoding e line endings (multiplataforma)

- UTF-8 sem BOM
- `.gitattributes`:
  ```
  * text=auto eol=lf
  *.bat text eol=crlf
  *.ps1 text eol=crlf
  ```
- VS Code: `"files.eol": "\n"` em `.vscode/settings.json`
- No Windows (relevante para você): rodar `git config --global core.autocrlf input` evita commits com CRLF

## Comandos para Bruno usar

```bash
# Bootstrap oficial (recomendado em projeto novo)
npx create-next-app@latest <nome> \
  --typescript --tailwind --app --eslint --src-dir=false \
  --import-alias "@/*" --use-npm --no-turbopack=false

# Adicionar Supabase
npm install @supabase/supabase-js @supabase/ssr

# Adicionar validação e forms
npm install zod react-hook-form @hookform/resolvers

# Inicializar shadcn
npx shadcn@latest init -d
npx shadcn@latest add button input form card

# Inicializar Supabase local
npx supabase init
npx supabase login
npx supabase link --project-ref <ref>

# Testes
npm install -D vitest @vitejs/plugin-react jsdom \
  @testing-library/react @testing-library/jest-dom @testing-library/user-event \
  @playwright/test
npx playwright install --with-deps
```

## `.env.example` (template)

```
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # NUNCA expor; só em código server

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Scaffold de migration Supabase

```bash
npx supabase migration new init_schema
# edita supabase/migrations/<timestamp>_init_schema.sql
npx supabase db push        # aplica no remoto linkado
npx supabase db reset       # reseta local
npm run db:types            # regenera types/db.ts
```

## Estrutura mínima do walking skeleton

Bruno entrega ao final do scaffold:
- Página `/` renderizando "Hello" via Server Component
- Cliente Supabase configurado nos dois lados
- Middleware funcional
- Migration inicial com 1 tabela e RLS habilitada
- Type DB gerado
- 1 teste unit verde, 1 e2e verde (smoke)
- `npm run build` passa sem warning
