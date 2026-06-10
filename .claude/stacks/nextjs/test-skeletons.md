# Skeletons de Teste — Next.js + Supabase

🪶 LIDO SOB DEMANDA por Sofia.

## Test framework

- **Unit**: Vitest 2+ (rápido, ESM nativo, compatível com TypeScript)
- **Component**: Vitest + React Testing Library (`@testing-library/react`) + `jsdom`
- **E2E**: Playwright (`@playwright/test`) — fluxo real navegador
- **Mocks de rede**: MSW v2 (`msw`) para integrações HTTP no client
- **Assertions**: `expect` do Vitest + `@testing-library/jest-dom`
- **Fixtures**: factories TypeScript em `tests/factories/`

Não usar Jest. Não usar Cypress (manter um único e2e runner — Playwright tem melhor suporte a Server Actions + RSC).

## `vitest.config.ts`

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    globals: true,
    coverage: { provider: "v8", reporter: ["text", "html"] },
  },
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
});
```

## Teste unitário — lógica pura

```ts
// tests/lib/scoring.test.ts
import { describe, it, expect } from "vitest";
import { computeRoundPoints } from "@/lib/scoring";

describe("computeRoundPoints", () => {
  it("dá 100 ao palpite mais próximo da resposta correta", () => {
    // Given
    const correct = 100;
    const guesses = [
      { playerId: "a", value: 90 },
      { playerId: "b", value: 110 },
      { playerId: "c", value: 50 },
    ];
    // When
    const result = computeRoundPoints(correct, guesses);
    // Then
    expect(result).toEqual([
      { playerId: "a", points: 100, distance: 10 },
      { playerId: "b", points: 80, distance: 10 },
      { playerId: "c", points: 60, distance: 50 },
    ]);
  });

  it("empate de distância mantém pontos iguais", () => {
    const result = computeRoundPoints(100, [
      { playerId: "a", value: 90 },
      { playerId: "b", value: 110 },
    ]);
    expect(result[0].points).toBe(result[1].points);
  });
});
```

## Teste de Server Action (mockando Supabase)

```ts
// tests/actions/submit-guess.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ supabaseServer: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { submitGuess } from "@/actions/submit-guess";
import { supabaseServer } from "@/lib/supabase/server";

describe("submitGuess", () => {
  beforeEach(() => vi.clearAllMocks());

  it("retorna invalid_input quando value não é número", async () => {
    const fd = new FormData();
    fd.set("roundId", crypto.randomUUID());
    fd.set("roomCode", "ABCDEF");
    fd.set("value", "NaN");
    const result = await submitGuess(fd);
    expect(result).toEqual({ ok: false, error: "invalid_input" });
  });

  it("rejeita usuário não autenticado", async () => {
    vi.mocked(supabaseServer).mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: null } }) },
    } as never);

    const fd = new FormData();
    fd.set("roundId", crypto.randomUUID());
    fd.set("roomCode", "ABCDEF");
    fd.set("value", "42");
    const result = await submitGuess(fd);
    expect(result).toEqual({ ok: false, error: "unauthenticated" });
  });
});
```

## Teste de componente client

```tsx
// tests/components/guess-form.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";

vi.mock("@/actions/submit-guess", () => ({
  submitGuess: vi.fn(async () => ({ ok: true })),
}));

import { GuessForm } from "@/components/room/guess-form";
import { submitGuess } from "@/actions/submit-guess";

describe("<GuessForm />", () => {
  it("envia o palpite e chama a action", async () => {
    render(<GuessForm roundId="00000000-0000-0000-0000-000000000001" roomCode="ABCDEF" />);
    await userEvent.type(screen.getByPlaceholderText(/palpite/i), "42");
    await userEvent.click(screen.getByRole("button"));
    expect(submitGuess).toHaveBeenCalledOnce();
  });
});
```

## E2E (Playwright) — fluxo de sala

```ts
// e2e/room-flow.spec.ts
import { test, expect } from "@playwright/test";

test("host cria sala e jogador palpita", async ({ browser }) => {
  const host = await browser.newContext();
  const player = await browser.newContext();
  const hostPage = await host.newPage();
  const playerPage = await player.newPage();

  await hostPage.goto("/");
  await hostPage.getByRole("button", { name: /criar sala/i }).click();
  const code = await hostPage.getByTestId("room-code").innerText();
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);

  await playerPage.goto("/");
  await playerPage.getByRole("button", { name: /entrar/i }).click();
  await playerPage.getByLabel(/c[oó]digo/i).fill(code);
  await playerPage.getByRole("button", { name: /entrar/i }).click();

  await hostPage.getByLabel(/pergunta/i).fill("Quanto é 2+2?");
  await hostPage.getByLabel(/resposta/i).fill("4");
  await hostPage.getByRole("button", { name: /iniciar rodada/i }).click();

  await expect(playerPage.getByText("Quanto é 2+2?")).toBeVisible();
  await playerPage.getByPlaceholder(/palpite/i).fill("4");
  await playerPage.getByRole("button", { name: /enviar/i }).click();

  await hostPage.getByRole("button", { name: /encerrar/i }).click();
  await expect(playerPage.getByText(/100 pts/)).toBeVisible();
});
```

## Test data builders

```ts
// tests/factories/room.ts
import { randomUUID } from "node:crypto";

export function buildRoom(overrides: Partial<Room> = {}): Room {
  return {
    id: randomUUID(),
    code: "ABCDEF",
    host_id: randomUUID(),
    status: "lobby",
    created_at: new Date().toISOString(),
    ...overrides,
  };
}
```

## Comandos para rodar

```bash
# Unit + component
npm run test            # vitest watch
npm run test -- --run   # one-shot (CI)
npm run test:coverage   # com cobertura

# E2E
npx playwright install --with-deps
npm run e2e             # playwright test
npm run e2e -- --ui     # modo interativo
```

## Cobertura mínima esperada

| Camada | Cobertura mínima |
|--------|-----------------|
| `lib/` (lógica pura — scoring, validators, room-code) | 95% |
| `actions/` (Server Actions) | 85% |
| Componentes client com lógica | 70% |
| Server Components (renderização) | smoke test via Playwright |
| `app/api/` Route Handlers | 80% |

## Banco de dados em teste

- **Unit**: mockar `supabaseServer()` — não tocar rede
- **Integration de queries**: opcional, banco Supabase local via CLI (`supabase start`) com `SUPABASE_URL=http://localhost:54321`
- **E2E**: ambiente de staging com banco dedicado; nunca rodar e2e contra produção
