import { describe, expect, it } from "vitest";

import {
  DURATION_SECONDS,
  isExpired,
  remainingSeconds,
  urgencyLevel,
} from "@/lib/round-timer";

/**
 * Cobre as partes PURAS do timer (ADR-002 §3). A derivação do remaining e a
 * rejeição por prazo são server-truth; aqui validamos a matemática sem Supabase.
 * Cada teste tem exatamente uma razão de falhar.
 */
describe("remainingSeconds", () => {
  it("retorna a duração quando o término está a 30s no futuro", () => {
    const now = 1_000_000;
    const endsAt = now + 30_000;
    expect(remainingSeconds(endsAt, now, 30)).toBe(30);
  });

  it("usa ceil: 19,2s restantes vira 20s (D7 — quem entra atrasado vê o restante)", () => {
    const now = 1_000_000;
    const endsAt = now + 19_200;
    expect(remainingSeconds(endsAt, now, 30)).toBe(20);
  });

  it("clamp inferior em 0 quando o prazo já passou", () => {
    const now = 1_000_000;
    const endsAt = now - 5_000;
    expect(remainingSeconds(endsAt, now, 30)).toBe(0);
  });

  it("clamp superior na duração quando endsAt está além do esperado", () => {
    const now = 1_000_000;
    const endsAt = now + 99_000;
    expect(remainingSeconds(endsAt, now, 30)).toBe(30);
  });

  it("usa DURATION_SECONDS por padrão", () => {
    const now = 0;
    const endsAt = now + DURATION_SECONDS * 1000;
    expect(remainingSeconds(endsAt, now)).toBe(DURATION_SECONDS);
  });

  it("retorna 0 para entradas não-finitas (defensivo)", () => {
    expect(remainingSeconds(NaN, 0, 30)).toBe(0);
    expect(remainingSeconds(0, Infinity, 30)).toBe(0);
  });
});

describe("isExpired (espelha o anti-cheat de submit-guess — ADR-002 §4)", () => {
  it("expirado quando now alcança o prazo", () => {
    expect(isExpired(1000, 1000)).toBe(true);
    expect(isExpired(1000, 2000)).toBe(true);
  });

  it("não expirado quando ainda há tempo", () => {
    expect(isExpired(2000, 1000)).toBe(false);
  });

  it("ends_at null = sem timer, nunca expira (rodada legada)", () => {
    expect(isExpired(null, 9_999_999)).toBe(false);
  });
});

describe("urgencyLevel (cores do DS-001)", () => {
  it("azul (calm) acima de 10s", () => {
    expect(urgencyLevel(30)).toBe("calm");
    expect(urgencyLevel(11)).toBe("calm");
  });

  it("laranja (warn) de 5 a 10s", () => {
    expect(urgencyLevel(10)).toBe("warn");
    expect(urgencyLevel(5)).toBe("warn");
  });

  it("vermelho (urgent) abaixo de 5s — pulso + tique", () => {
    expect(urgencyLevel(4)).toBe("urgent");
    expect(urgencyLevel(0)).toBe("urgent");
  });
});
