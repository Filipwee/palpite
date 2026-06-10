import { describe, expect, it } from "vitest";

import {
  allPlayersGuessed,
  computeRoundWinner,
  type Guess,
  POINTS_PER_ROUND,
} from "@/lib/scoring";

/**
 * Cobre a regra "Preço Certo" (D4). Cada teste tem exatamente uma razão de falhar.
 * submittedAt em ISO-8601 UTC; comparação lexicográfica equivale à cronológica.
 */
describe("computeRoundWinner", () => {
  it("caso base: vence o maior value que não ultrapassa a resposta", () => {
    // Given três palpites abaixo da resposta correta (100)
    const guesses: Guess[] = [
      { playerId: "a", value: 50, submittedAt: "2026-06-09T10:00:00Z" },
      { playerId: "b", value: 90, submittedAt: "2026-06-09T10:00:01Z" },
      { playerId: "c", value: 70, submittedAt: "2026-06-09T10:00:02Z" },
    ];
    // When calcula o vencedor
    const result = computeRoundWinner(guesses, 100);
    // Then vence o de maior value (b=90) com POINTS_PER_ROUND
    expect(result).toEqual({ winnerId: "b", points: POINTS_PER_ROUND });
  });

  it("acerto exato na resposta vence (value == correctAnswer é elegível)", () => {
    const guesses: Guess[] = [
      { playerId: "a", value: 99, submittedAt: "2026-06-09T10:00:00Z" },
      { playerId: "b", value: 100, submittedAt: "2026-06-09T10:00:01Z" },
    ];
    const result = computeRoundWinner(guesses, 100);
    expect(result).toEqual({ winnerId: "b", points: POINTS_PER_ROUND });
  });

  it("empate no value vencedor: vence quem enviou primeiro (menor submittedAt)", () => {
    // 'b' enviou antes de 'a', ambos com value 90 (o maior elegível)
    const guesses: Guess[] = [
      { playerId: "a", value: 90, submittedAt: "2026-06-09T10:00:05Z" },
      { playerId: "b", value: 90, submittedAt: "2026-06-09T10:00:01Z" },
      { playerId: "c", value: 30, submittedAt: "2026-06-09T10:00:00Z" },
    ];
    const result = computeRoundWinner(guesses, 100);
    expect(result.winnerId).toBe("b");
  });

  it("todos ultrapassam: ninguém pontua (winnerId null, points 0)", () => {
    const guesses: Guess[] = [
      { playerId: "a", value: 120, submittedAt: "2026-06-09T10:00:00Z" },
      { playerId: "b", value: 101, submittedAt: "2026-06-09T10:00:01Z" },
    ];
    const result = computeRoundWinner(guesses, 100);
    expect(result).toEqual({ winnerId: null, points: 0 });
  });

  it("lista vazia: ninguém pontua", () => {
    expect(computeRoundWinner([], 100)).toEqual({ winnerId: null, points: 0 });
  });

  it("um só jogador abaixo da resposta vence", () => {
    const guesses: Guess[] = [
      { playerId: "solo", value: 42, submittedAt: "2026-06-09T10:00:00Z" },
    ];
    expect(computeRoundWinner(guesses, 100)).toEqual({
      winnerId: "solo",
      points: POINTS_PER_ROUND,
    });
  });

  it("um só jogador que ultrapassa não pontua", () => {
    const guesses: Guess[] = [
      { playerId: "solo", value: 150, submittedAt: "2026-06-09T10:00:00Z" },
    ];
    expect(computeRoundWinner(guesses, 100)).toEqual({
      winnerId: null,
      points: 0,
    });
  });

  it("mistura elegíveis e não-elegíveis: ignora quem ultrapassou", () => {
    const guesses: Guess[] = [
      { playerId: "over", value: 200, submittedAt: "2026-06-09T10:00:00Z" },
      { playerId: "under", value: 80, submittedAt: "2026-06-09T10:00:01Z" },
    ];
    expect(computeRoundWinner(guesses, 100).winnerId).toBe("under");
  });
});

/**
 * Critério de encerramento antecipado (M1): fecha quando todos os jogadores da
 * sala já palpitaram. Função pura — testável sem Supabase.
 */
describe("allPlayersGuessed", () => {
  it("falso quando ainda faltam palpites", () => {
    expect(allPlayersGuessed(2, 3)).toBe(false);
  });

  it("verdadeiro quando o nº de palpites iguala o nº de jogadores", () => {
    expect(allPlayersGuessed(3, 3)).toBe(true);
  });

  it("verdadeiro (robustez) quando o contador ultrapassa o total", () => {
    expect(allPlayersGuessed(4, 3)).toBe(true);
  });

  it("falso com host sozinho que palpita (1 de 1) — não encerra com 1 jogador", () => {
    // Decisão do Filipe: 1 único palpite nunca fecha; exige ≥ 2 jogadores.
    expect(allPlayersGuessed(1, 1)).toBe(false);
  });

  it("falso com 2 jogadores e só 1 palpite", () => {
    expect(allPlayersGuessed(1, 2)).toBe(false);
  });

  it("verdadeiro com 2 jogadores e ambos palpitaram", () => {
    expect(allPlayersGuessed(2, 2)).toBe(true);
  });

  it("falso quando a sala não tem jogadores (não fecha sala vazia)", () => {
    expect(allPlayersGuessed(0, 0)).toBe(false);
  });
});
