# Skeletons de Código — Next.js (App Router) + Supabase

🪶 LIDO SOB DEMANDA por Renata (frontend/full-stack) e Lucas (server logic).
Quando criam algo do tipo abaixo, **usam o skeleton** — não inventam estrutura.

## Page (Server Component) com fetch + ilha client

```tsx
// app/sala/[code]/page.tsx
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { GuessForm } from "@/components/room/guess-form";
import { Ranking } from "@/components/room/ranking";

export const dynamic = "force-dynamic"; // dado muda em realtime

type Props = { params: Promise<{ code: string }> };

export default async function RoomPage({ params }: Props) {
  const { code } = await params;
  const sb = await supabaseServer();

  const { data: room } = await sb.from("rooms")
    .select("id, status").eq("code", code).maybeSingle();
  if (!room) notFound();

  const { data: round } = await sb.from("rounds")
    .select("id, question, status")
    .eq("room_id", room.id)
    .order("created_at", { ascending: false })
    .limit(1).maybeSingle();

  return (
    <main className="mx-auto max-w-xl space-y-6 p-6">
      <h1 className="text-2xl font-semibold">{round?.question ?? "Aguardando..."}</h1>
      {round?.status === "open" && <GuessForm roundId={round.id} />}
      {round?.status === "closed" && <Ranking roundId={round.id} />}
    </main>
  );
}
```

## Layout

```tsx
// app/sala/[code]/layout.tsx
import { ReactNode } from "react";

type Props = { children: ReactNode; params: Promise<{ code: string }> };

export default async function RoomLayout({ children, params }: Props) {
  const { code } = await params;
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b p-4 text-sm text-muted-foreground">
        Sala <span className="font-mono font-semibold">{code}</span>
      </header>
      {children}
    </div>
  );
}
```

## Server Action (mutação)

```ts
// actions/submit-guess.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";

const Input = z.object({
  roundId: z.string().uuid(),
  roomCode: z.string().length(6),
  value: z.number().finite(),
});

type Result = { ok: true } | { ok: false; error: string };

export async function submitGuess(formData: FormData): Promise<Result> {
  const parsed = Input.safeParse({
    roundId: formData.get("roundId"),
    roomCode: formData.get("roomCode"),
    value: Number(formData.get("value")),
  });
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { ok: false, error: "unauthenticated" };

  const { error } = await sb.from("guesses").upsert(
    { round_id: parsed.data.roundId, player_id: user.id, value: parsed.data.value },
    { onConflict: "round_id,player_id" },
  );
  if (error) return { ok: false, error: "db_error" };

  revalidatePath(`/sala/${parsed.data.roomCode}`);
  return { ok: true };
}
```

## Client Component (form com Server Action + RHF)

```tsx
// components/room/guess-form.tsx
"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { submitGuess } from "@/actions/submit-guess";

const FormSchema = z.object({ value: z.number().finite() });
type FormValues = z.infer<typeof FormSchema>;

type Props = { roundId: string; roomCode: string };

export function GuessForm({ roundId, roomCode }: Props) {
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, formState: { errors } } =
    useForm<FormValues>({ resolver: zodResolver(FormSchema) });

  const onSubmit = handleSubmit((values) => {
    const fd = new FormData();
    fd.set("roundId", roundId);
    fd.set("roomCode", roomCode);
    fd.set("value", String(values.value));
    startTransition(async () => {
      const result = await submitGuess(fd);
      if (!result.ok) console.error(result.error);
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input
        type="number" step="any" {...register("value", { valueAsNumber: true })}
        className="w-full rounded border p-2" placeholder="Seu palpite"
      />
      {errors.value && <p className="text-sm text-destructive">Valor inválido</p>}
      <button type="submit" disabled={pending}
              className="w-full rounded bg-primary py-2 text-primary-foreground disabled:opacity-50">
        {pending ? "Enviando..." : "Enviar palpite"}
      </button>
    </form>
  );
}
```

## Hook de Realtime

```ts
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
          { event: "*", schema: "public", table: "guesses" },
          () => router.refresh())
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, [roomId, router]);
}
```

## Schema Zod compartilhado

```ts
// lib/validators/guess.ts
import { z } from "zod";

export const RoomCodeSchema = z.string().regex(/^[A-HJ-NP-Z2-9]{6}$/);
export const GuessInputSchema = z.object({
  roundId: z.string().uuid(),
  value: z.number().finite(),
});
export type GuessInput = z.infer<typeof GuessInputSchema>;
```

## Lib Supabase server

```ts
// lib/supabase/server.ts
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
        setAll: (list) =>
          list.forEach(({ name, value, options }) => {
            try { cookieStore.set(name, value, options); } catch { /* RSC */ }
          }),
      },
    }
  );
}
```

## Lib Supabase browser

```ts
// lib/supabase/client.ts
import { createBrowserClient } from "@supabase/ssr";

export const supabaseBrowser = () =>
  createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
```

## Middleware (refresh de sessão)

```ts
// middleware.ts
import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    }
  );
  await sb.auth.getUser(); // refresh
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
```

## Error boundary

```tsx
// app/sala/[code]/error.tsx
"use client";
export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="p-6">
      <h2 className="text-lg">Algo deu errado</h2>
      <p className="text-sm text-muted-foreground">{error.message}</p>
      <button onClick={reset} className="mt-3 underline">Tentar novamente</button>
    </div>
  );
}
```

## Erro de domínio (quando precisa)

```ts
// lib/errors.ts
export class DomainError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = "DomainError";
  }
}
```

Use em código puro de domínio (`lib/scoring.ts`, etc.). Server Actions traduzem
para o shape `{ ok: false, error: code }`.
