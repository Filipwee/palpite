# Regras de Linguagem — Next.js (App Router) + TypeScript

🪶 LIDO SOB DEMANDA por Renata (frontend/full-stack), Lucas (server logic) e
Otávio (review). Convenções específicas de Next.js App Router que vão além
das regras genéricas de React/TypeScript.

## Versão e features obrigatórias

- Next.js **15+** com App Router (`app/`)
- React **19+** (Server Components estáveis)
- Node **20+**
- TypeScript **5+** com `strict: true`, `noUncheckedIndexedAccess: true`, `verbatimModuleSyntax: true`
- ESM only — sem `require()`

## `tsconfig.json` mínimo

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "ES2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "ESNext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

## Nomenclatura

| Elemento | Convenção | Exemplo |
|----------|-----------|---------|
| Página App Router | `page.tsx` (literal) | `app/sala/[code]/page.tsx` |
| Layout | `layout.tsx` (literal) | `app/sala/layout.tsx` |
| Loading | `loading.tsx` (literal) | `app/loading.tsx` |
| Error boundary | `error.tsx` (literal) | `app/sala/error.tsx` |
| Route group | `(nome)` | `app/(marketing)/` |
| Componente | PascalCase | `GuessForm.tsx` |
| Server Action | camelCase (verbo) | `submitGuess` em `actions/submit-guess.ts` |
| Hook | `useNome` | `useRoomChannel.ts` |
| Tipo/Type | PascalCase | `type Room`, `type GuessInput` |
| Constante exportada | SCREAMING_SNAKE | `MAX_PLAYERS_PER_ROOM` |
| Arquivo de utilitário | kebab-case | `room-code.ts` |
| Schema Zod | sufixo `Schema` | `GuessInputSchema` |

## Server vs Client — regra de ouro

Tudo é **Server Component por default**. Só vire Client (`"use client"`) quando precisa de:
- Hooks (`useState`, `useEffect`, `useRouter`, etc.)
- Event handlers (`onClick`, `onChange`)
- APIs do browser (`window`, `localStorage`, `IntersectionObserver`)
- Bibliotecas que só rodam no client (ex: `framer-motion`)

**Não** vire Client por "via das dúvidas". Componente Client puxa filhos Client em cascata → bundle infla.

## Mutations — Server Actions, não Route Handlers

```ts
// ✅ Padrão: Server Action
"use server";
import { z } from "zod";

const Input = z.object({ roomCode: z.string().length(6), value: z.number() });

export async function submitGuess(formData: FormData) {
  const parsed = Input.safeParse({
    roomCode: formData.get("roomCode"),
    value: Number(formData.get("value")),
  });
  if (!parsed.success) return { error: "invalid_input" };
  // ... lógica
  return { ok: true };
}
```

Route Handlers (`app/api/.../route.ts`) **só** quando:
- Webhook externo (Supabase, Stripe, GitHub) precisa de URL pública
- Precisa de `GET` cacheável
- Cliente não-Next consome (ex: app mobile)

## Regras de código (limites duros)

- Máximo **80 linhas** por Server Action / função de domínio
- Máximo **250 linhas** por componente — se passar, decompor
- Máximo **5 parâmetros** por função; mais que isso → objeto tipado
- **Zero** `any` (use `unknown` + narrow)
- **Zero** `@ts-ignore` (`@ts-expect-error` com comentário explicando se inevitável)
- **Zero** `fetch` em Client Component para dado próprio do app — use Server Component ou Server Action
- **Zero** chave secreta (`SERVICE_ROLE_KEY`, etc.) em código que possa virar bundle do client
- Variáveis com `NEXT_PUBLIC_*` são públicas por design — **nunca** colocar segredo lá

## Validação obrigatória em fronteira

Toda Server Action / Route Handler valida input com Zod **antes** de tocar DB.
Schemas compartilhados ficam em `lib/validators/` para reuso server + client (RHF resolver).

```ts
// lib/validators/guess.ts
import { z } from "zod";
export const GuessInputSchema = z.object({
  roomCode: z.string().regex(/^[A-HJ-NP-Z2-9]{6}$/),
  value: z.number().finite(),
});
export type GuessInput = z.infer<typeof GuessInputSchema>;
```

## Cache e revalidação

Defaults Next 15: `fetch` **não** é cacheado por default. Decisões de cache são
explícitas. Em Server Components que leem do Supabase:

```ts
// Forçar dinâmico quando dado muda em tempo real (default seguro)
export const dynamic = "force-dynamic";

// OU revalidar por tag após mutação
import { revalidateTag } from "next/cache";
revalidateTag(`room:${code}`);
```

## Log estruturado

`console.log` no servidor vai pro Vercel Logs como linha simples. Preferir
formato JSON com campos fixos:

```ts
console.log(JSON.stringify({
  level: "info",
  event: "guess_submitted",
  room_code: code,
  player_id: playerId,
  ts: new Date().toISOString(),
}));
```

Em prototype OK; em production considerar `pino` ou Vercel Log Drains para
Axiom/Datadog.

## Tratamento de erro

- Server Action retorna `{ ok: true, data }` ou `{ ok: false, error: "código" }`. **Não** jogar exception cross-boundary para o client.
- `error.tsx` em cada rota crítica para fallback de runtime
- `notFound()` para 404 explícito; `redirect()` para fluxo de auth/permissão
- Erros de Supabase: sempre checar `.error` antes de usar `.data`

## Imports — ordem

```ts
// 1. React / Next
import { Suspense } from "react";
import Link from "next/link";

// 2. Libs externas
import { z } from "zod";

// 3. Internos (alias @/)
import { supabaseServer } from "@/lib/supabase/server";
import { GuessInputSchema } from "@/lib/validators/guess";

// 4. Relativos (mesma feature) — evitar se possível, prefira alias
import { Ranking } from "./ranking";
```

## Diferenças importantes vs `typescript-react` (Vite SPA)

| Aspecto | `nextjs` | `typescript-react` |
|---|---|---|
| Roteamento | filesystem (`app/`) | React Router |
| Data fetching | Server Components / Server Actions | TanStack Query no client |
| State server | RSC + revalidate | TanStack Query cache |
| Bundling | Next/Turbopack | Vite |
| Deploy | Vercel-first | qualquer estático + API separada |
| SEO/SSR | nativo | precisa SSG manual |
| Forms | RHF + Server Action | RHF + axios + TanStack mutation |

Se vier de `typescript-react`, o instinto de "buscar dado no client via React Query" é o erro mais comum — em Next, leia no Server Component, passe como prop.
