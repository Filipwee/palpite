# Estratégia de testes — Etapa 4 (Server Actions)

Autor: Sofia (tester) | Data: 2026-06-09

## Princípio

Server Actions são **cola de I/O** sobre peças puras já testadas
(`lib/scoring`, `lib/room-code`, `lib/validators`, `lib/identity`). Testar a cola
de forma honesta exige um **Supabase real** — mockar o client inteiro produziria
um teste que valida o mock, não o comportamento (anti-pattern explícito no
pedido e em `wisdom/testing.md`).

## O que é unit-testado (sem Supabase)

- `lib/scoring`, `lib/room-code`, `lib/validators` — 40 testes da Etapa 3 (regra D4,
  geração/validação de código, schemas Zod com edge cases).
- `actions/supabase-errors` — helper puro de mapeamento de erro (SQLSTATE 23505 →
  retry de colisão). Determinístico, sem I/O → `tests/supabase-errors.test.ts`.

## O que NÃO é unit-testado (exige Supabase real)

- O fluxo de I/O das 6 actions (create-room, join-room, start-round, submit-guess,
  close-round, get-room-state). Aqui o valor está na integração: insert/upsert,
  constraints unique, RLS bypass via service role, transições de status.

## Como validar as actions (quando houver Supabase)

1. **Smoke E2E manual (DoD)** — executar o fluxo real localmente:
   criar sala → entrar com 2 abas → start-round (host) → submit-guess (×2) →
   close-round → conferir winnerId/score → get-room-state em open (só contagem)
   e em closed (valores revelados).
2. **Teste de integração automatizado (futuro)** — contra `supabase start` local
   ou um schema de teste no cloud, recriando migrations 001–003 do zero. Exercita
   as actions de verdade, incluindo a apuração D4 ponta-a-ponta e o anti-cheat D3
   (contador em open não vaza valores).

## Bloqueio atual

NÃO existe projeto Supabase provisionado (nem cloud, nem local). Sem ele:
- smoke E2E real não roda;
- testes de integração não rodam.

O gate da Etapa 4 fecha apenas em **typecheck + build + unit puros**. Decisão de
provisionamento (cloud free vs. `supabase start` via Docker) está com o Filipe
— ver sinalização no handoff da Etapa 4.
