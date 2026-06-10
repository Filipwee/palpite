# Padrões — Next.js (App Router) + Supabase

🪶 LIDO SOB DEMANDA por Renata/Lucas (escrever) e Otávio (revisar).
Padrões idiomáticos do ecossistema App Router + Supabase que o time adota.

> Universais (SOLID, Clean Code, error handling) em `rules/wisdom/`.
> Específicos de React (composição, key, lifting state) em `typescript-react/patterns.md` quando relevante.

## Padrão 1 — Server-first, Client em ilhas

**Quando usar:** sempre. Construa a tela como Server Component buscando dados;
empurre interatividade para componentes filhos pequenos marcados `"use client"`.

```tsx
// app/sala/[code]/page.tsx  (Server)
import { supabaseServer } from "@/lib/supabase/server";
import { GuessForm } from "@/components/room/guess-form"; // client island

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const sb = await supabaseServer();
  const { data: round } = await sb.from("rounds")
    .select("id, question, status")
    .eq("room_code", code).eq("status", "open").maybeSingle();

  return (
    <main>
      <h1>{round?.question ?? "Aguardando pergunta..."}</h1>
      {round && <GuessForm roundId={round.id} />}
    </main>
  );
}
```

**Alternativa rejeitada:** tela inteira `"use client"` + `useEffect` para fetch.
Por quê: TTFB pior, sem SSR de SEO, bundle infla, perde streaming.

## Padrão 2 — Server Action com retorno tipado e Zod

**Quando usar:** toda mutação disparada por form/botão na UI Next.

```ts
// actions/submit-guess.ts
"use server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { revalidateTag } from "next/cache";

const Input = z.object({ roundId: z.string().uuid(), value: z.number().finite() });
type Result = { ok: true } | { ok: false; error: string };

export async function submitGuess(formData: FormData): Promise<Result> {
  const parsed = Input.safeParse({
    roundId: formData.get("roundId"),
    value: Number(formData.get("value")),
  });
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { ok: false, error: "unauthenticated" };

  const { error } = await sb.from("guesses").upsert({
    round_id: parsed.data.roundId,
    player_id: user.id,
    value: parsed.data.value,
  }, { onConflict: "round_id,player_id" });

  if (error) return { ok: false, error: "db_error" };
  revalidateTag(`round:${parsed.data.roundId}`);
  return { ok: true };
}
```

Regras: validar input → autenticar → mutar → revalidar → retornar resultado discriminado.

## Padrão 3 — Supabase clients separados (server vs browser)

**Quando usar:** sempre. Nunca compartilhe a mesma instância entre os dois mundos.

```ts
// lib/supabase/server.ts — para RSC, Server Actions, Route Handlers
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function supabaseServer() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list) => list.forEach(({ name, value, options }) => {
          try { cookieStore.set(name, value, options); } catch { /* no-op em RSC */ }
        }),
      },
    }
  );
}

// lib/supabase/client.ts — para Client Components / browser
import { createBrowserClient } from "@supabase/ssr";
export const supabaseBrowser = () =>
  createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
```

**Alternativa rejeitada:** `createClient` antigo (`@supabase/supabase-js` direto). Por quê:
não persiste sessão via cookies httpOnly, quebra middleware/SSR.

## Padrão 4 — Realtime via canal por sala

**Quando usar:** UI precisa reagir a mudanças (rounds, guesses) sem polling.

```tsx
// components/room/use-room-channel.ts
"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export function useRoomChannel(roomId: string) {
  const router = useRouter();
  useEffect(() => {
    const sb = supabaseBrowser();
    const ch = sb.channel(`room:${roomId}`)
      .on("postgres_changes",
          { event: "*", schema: "public", table: "rounds", filter: `room_id=eq.${roomId}` },
          () => router.refresh())
      .on("postgres_changes",
          { event: "*", schema: "public", table: "guesses", filter: `room_id=eq.${roomId}` },
          () => router.refresh())
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, [roomId, router]);
}
```

`router.refresh()` re-roda os Server Components da rota — dados frescos sem
remontar a árvore client. Padrão "RSC + realtime trigger".

## Padrão 5 — Row Level Security é a fronteira de segurança

Nunca confiar em filtro do lado app. RLS no Supabase é a porta. Toda tabela
tem RLS habilitada antes de ir para produção. Anon key + RLS = ok no client.

```sql
alter table guesses enable row level security;

-- jogador só vê palpites quando rodada fechou (anti-cheat)
create policy "guesses_read_after_close" on guesses for select
  using (
    exists (select 1 from rounds r
            where r.id = guesses.round_id and r.status = 'closed')
  );

-- jogador só insere palpite no próprio nome
create policy "guesses_insert_self" on guesses for insert
  with check (player_id = auth.uid());
```

## Padrão 6 — Identidade anônima via `supabase.auth.signInAnonymously()`

**Quando usar:** jogos casuais, demos, qualquer fluxo sem cadastro.
Dá `auth.uid()` para usar em RLS. Sessão persiste em cookie httpOnly via `@supabase/ssr`.

```ts
const sb = supabaseBrowser();
let { data: { user } } = await sb.auth.getUser();
if (!user) {
  const { data, error } = await sb.auth.signInAnonymously();
  if (error) throw error;
  user = data.user;
}
```

Habilitar "Anonymous Sign-ins" no painel Supabase. **Não usar cookie próprio
com UUID manual** quando essa feature está disponível — perde integração com RLS.

## Padrão 7 — `revalidatePath` / `revalidateTag` após mutação

Toda Server Action que muda dado lido por Server Component **revalida**:

```ts
import { revalidatePath, revalidateTag } from "next/cache";
revalidatePath(`/sala/${code}`);    // por rota
revalidateTag(`room:${code}`);      // por tag usada em fetch
```

Sem isso o usuário vê dado velho até refresh duro.

## Padrão 8 — `unstable_cache` para queries pesadas com TTL

```ts
import { unstable_cache } from "next/cache";

export const getRoomBoard = unstable_cache(
  async (code: string) => { /* ... */ },
  ["room-board"],
  { tags: ["room"], revalidate: 60 },
);
```

## Padrão 9 — Streaming com Suspense

```tsx
<Suspense fallback={<RankingSkeleton />}>
  <Ranking roundId={id} />
</Suspense>
```

Server Component que faz query lenta vive dentro do `<Suspense>`. Resto da
página renderiza antes.

## Padrões emprestados de outras stacks — usar com critério

- **Repository pattern** (vindo de Java/Spring): para Next + Supabase é geralmente *overkill*. Server Action chamando `sb.from(...)` direto é idiomático. Use repository só se houver lógica complexa em volta de várias tabelas.
- **TanStack Query** (vindo de SPA): em código novo com App Router, prefira Server Components + revalidate. TanStack Query só faz sentido em sub-árvores Client com interação intensa (drag & drop, autocomplete).
- **Redux/Zustand global**: raríssimo em App Router. Server state vive no servidor; client state é local ou via `useReducer` por feature.
