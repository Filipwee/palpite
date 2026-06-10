# Anti-Patterns — Next.js (App Router) + Supabase

🪶 LIDO SOB DEMANDA por Renata/Lucas (escrever) e Otávio (revisar).
Footguns específicos do App Router e da integração com Supabase. Bloqueadores em review.

> Universais (God Class, N+1, Magic String) em `rules/wisdom/anti-patterns.md`.

## Anti-pattern 1 — `"use client"` na raiz da página

```tsx
// ❌ ruim — app/sala/[code]/page.tsx
"use client";
export default function Page() {
  const [data, setData] = useState(null);
  useEffect(() => { fetch("/api/...").then(r => r.json()).then(setData); }, []);
  return <div>{data?.question}</div>;
}
```

```tsx
// ✅ melhor — RSC busca, ilha client só onde precisa de interação
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const sb = await supabaseServer();
  const { data: round } = await sb.from("rounds").select().eq("room_code", code).maybeSingle();
  return <>{round?.question} <GuessForm roundId={round!.id} /></>;
}
```

**Por que é ruim:** perde streaming, perde SSR de SEO, força bundle JS pesado e leitura
client-side com flash de loading. É o erro #1 de quem vem de SPA.

## Anti-pattern 2 — `SUPABASE_SERVICE_ROLE_KEY` exposta

```ts
// ❌ catastrófico — qualquer variável NEXT_PUBLIC vai pro bundle do browser
const sb = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY!);
```

```ts
// ✅ service role só em código garantidamente server (Server Action, Route Handler, RSC)
//    e SEM prefixo NEXT_PUBLIC
import { createClient } from "@supabase/supabase-js";
const sbAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,  // sem NEXT_PUBLIC
  { auth: { persistSession: false } }
);
```

**Por que é ruim:** service role ignora RLS — vazá-la = banco aberto. Nunca importar
o módulo que cria o admin client em arquivo que possa virar bundle (sem `"use client"` em qualquer lugar da cadeia, sem import de Client Component).

## Anti-pattern 3 — Confiar em filtro do app em vez de RLS

```ts
// ❌ ruim — só funciona enquanto ninguém chamar a API direto
const { data } = await sb.from("guesses").select().eq("player_id", currentUserId);
```

```sql
-- ✅ RLS faz a fronteira; query do app fica simples
create policy "guesses_self" on guesses for select using (player_id = auth.uid());
```

**Por que é ruim:** anon key é pública. Sem RLS, qualquer um faz `select *` no banco.

## Anti-pattern 4 — Mutação sem `revalidate*`

```ts
// ❌ ruim
"use server";
export async function closeRound(id: string) {
  await sb.from("rounds").update({ status: "closed" }).eq("id", id);
  // jogadores continuam vendo "open" até refresh duro
}
```

```ts
// ✅ revalidar a rota afetada
"use server";
export async function closeRound(id: string, roomCode: string) {
  await sb.from("rounds").update({ status: "closed" }).eq("id", id);
  revalidatePath(`/sala/${roomCode}`);
  revalidatePath(`/sala/${roomCode}/host`);
}
```

**Por que é ruim:** UI dessincroniza do servidor; relatos de "tá quebrado" que somem com F5.

## Anti-pattern 5 — Cookie/localStorage para identidade quando há `signInAnonymously`

```ts
// ❌ ruim
const playerId = cookies().get("player_id")?.value ?? crypto.randomUUID();
// ... usa em queries do Supabase como filtro de app
```

```ts
// ✅ usa identidade nativa do Supabase
const { data: { user } } = await sb.auth.getUser();
if (!user) await sb.auth.signInAnonymously();
// agora auth.uid() funciona em RLS
```

**Por que é ruim:** identidade caseira não integra com RLS — você fica preso a filtros de app (Anti-pattern 3) e perde anti-cheat estrutural.

## Anti-pattern 6 — Route Handler quando Server Action serve

```ts
// ❌ desnecessário
// app/api/submit-guess/route.ts
export async function POST(req: Request) { /* parse JSON, validate, mutate */ }

// + no client:
fetch("/api/submit-guess", { method: "POST", body: JSON.stringify({ value }) });
```

```ts
// ✅ Server Action — sem camada de API, tipos compartilhados
"use server";
export async function submitGuess(formData: FormData) { /* ... */ }

// no client:
<form action={submitGuess}> ... </form>
```

**Por que é ruim:** adiciona uma camada (roteamento, serialização, parsing) sem ganho. Route Handler só quando webhook externo, GET cacheável, ou cliente não-Next.

## Anti-pattern 7 — WebSocket cru (`ws`, `socket.io`) na Vercel

```ts
// ❌ não funciona na Vercel (Serverless Functions são stateless e curtas)
import { WebSocketServer } from "ws";
const wss = new WebSocketServer({ port: 3001 });
```

```ts
// ✅ Supabase Realtime, Pusher, Ably ou outro managed
const ch = sb.channel(`room:${id}`).on("postgres_changes", ..., handler).subscribe();
```

**Por que é ruim:** Vercel Functions têm timeout (10s hobby / 60s pro / 300s enterprise) e nenhuma persistência de conexão. WebSocket exige processo long-running — precisa migrar deploy ou usar managed. Para este projeto, Supabase Realtime já está na stack.

## Anti-pattern 8 — `fetch` no Client Component para dado do próprio app

```tsx
// ❌ ruim
"use client";
function Ranking() {
  const [list, setList] = useState([]);
  useEffect(() => { fetch("/api/ranking").then(r => r.json()).then(setList); }, []);
  return <ul>{list.map(...)}</ul>;
}
```

```tsx
// ✅ Server Component lê direto do Supabase
async function Ranking({ roundId }: { roundId: string }) {
  const sb = await supabaseServer();
  const { data } = await sb.from("guesses").select("...").eq("round_id", roundId);
  return <ul>{data?.map(...)}</ul>;
}
```

**Por que é ruim:** dobra a latência (browser → Vercel → Supabase em vez de Vercel → Supabase), perde streaming, perde cache de Next.

## Anti-pattern 9 — Esquecer `await` em `cookies()` / `params` / `headers()` (Next 15)

```ts
// ❌ erro de runtime — em Next 15 são Promises
const code = params.code;
const cookie = cookies().get("session");
```

```ts
// ✅
const { code } = await params;
const cookieStore = await cookies();
const session = cookieStore.get("session");
```

**Por que é ruim:** mudou em Next 15. TypeScript pega se `strict` está on, mas muito código gerado por LLM ainda assume API antiga.

## Anti-pattern 10 — Marcar `dynamic = "force-dynamic"` em tudo "por segurança"

```ts
// ❌ ruim em página estática
export const dynamic = "force-dynamic";
```

**Por que é ruim:** desliga ISR, SSG, cache de fetch — perde quase todas as features de performance do Next. Use só onde o dado realmente varia por requisição (auth, realtime). Para conteúdo estático/semi-estático, deixe o default.

## Anti-pattern 11 — Loops `await` em queries Supabase (N+1)

```ts
// ❌ ruim
for (const player of players) {
  const { data: score } = await sb.from("scores").select().eq("player_id", player.id);
  // ...
}
```

```ts
// ✅ uma query com IN, ou JOIN via embedding do PostgREST
const { data } = await sb.from("scores").select("*").in("player_id", players.map(p => p.id));
// ou
const { data } = await sb.from("players").select("*, scores(*)").eq("room_id", roomId);
```

## Anti-pattern 12 — `"use server"` no topo de arquivo com export não-action

```ts
// ❌ erro
"use server";
export const MAX_PLAYERS = 8;          // <-- erro: não é função
export async function joinRoom() { ... }
```

**Por que é ruim:** `"use server"` em arquivo exige que todo export seja função async. Mover constantes/tipos para outro arquivo, ou usar `"use server"` inline na função.
