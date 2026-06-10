import { describe, expect, it } from "vitest";

import {
  computeFinalStandings,
  DEFAULT_TOTAL_ROUNDS,
  isGameFinished,
  isRoundOption,
  ROUND_OPTIONS,
  type FinalStandingPlayer,
} from "@/lib/game-config";

/**
 * Cobre as partes puras de fim de jogo (PB-005 / ADR-006). Cada teste tem
 * exatamente uma razão de falhar.
 */

describe("ROUND_OPTIONS / isRoundOption", () => {
  it("expõe exatamente 3, 5 e 10", () => {
    expect([...ROUND_OPTIONS]).toEqual([3, 5, 10]);
  });

  it("default é 5 (médio) e é uma opção válida", () => {
    expect(DEFAULT_TOTAL_ROUNDS).toBe(5);
    expect(isRoundOption(DEFAULT_TOTAL_ROUNDS)).toBe(true);
  });

  it.each([3, 5, 10])("aceita opção válida %i", (n) => {
    expect(isRoundOption(n)).toBe(true);
  });

  it.each([0, 1, 2, 4, 6, 7, 11, 100, -3])("rejeita opção inválida %i", (n) => {
    expect(isRoundOption(n)).toBe(false);
  });
});

describe("isGameFinished", () => {
  it("não termina antes de atingir o alvo", () => {
    expect(isGameFinished(2, 3)).toBe(false);
  });

  it("termina exatamente no alvo", () => {
    expect(isGameFinished(3, 3)).toBe(true);
  });

  it("termina se ultrapassar o alvo (robustez a corrida)", () => {
    expect(isGameFinished(4, 3)).toBe(true);
  });

  it("zero rodadas jogadas nunca termina (alvo > 0)", () => {
    expect(isGameFinished(0, 5)).toBe(false);
  });
});

describe("computeFinalStandings", () => {
  const mk = (
    id: string,
    score: number,
    joinedAt?: string,
  ): FinalStandingPlayer => ({ id, name: id.toUpperCase(), score, joinedAt });

  it("campeão único = maior score; ranking ordenado desc", () => {
    // Given três jogadores com scores distintos
    const players = [mk("a", 1), mk("b", 3), mk("c", 2)];
    // When apura o ranking final
    const { ranking, champions, topScore } = computeFinalStandings(players);
    // Then b é o único campeão e o ranking é 3,2,1
    expect(topScore).toBe(3);
    expect(champions.map((c) => c.id)).toEqual(["b"]);
    expect(ranking.map((p) => p.id)).toEqual(["b", "c", "a"]);
  });

  it("empate de score no topo = CO-CAMPEÕES (regra de produto)", () => {
    // Given dois jogadores empatados no maior score
    const players = [
      mk("a", 2, "2026-06-09T10:00:00Z"),
      mk("b", 2, "2026-06-09T10:00:01Z"),
      mk("c", 1, "2026-06-09T10:00:02Z"),
    ];
    // When apura
    const { champions, topScore } = computeFinalStandings(players);
    // Then ambos os de score 2 são campeões
    expect(topScore).toBe(2);
    expect(champions.map((c) => c.id).sort()).toEqual(["a", "b"]);
  });

  it("empate de score: ordem de exibição é estável por joinedAt asc", () => {
    const players = [
      mk("b", 2, "2026-06-09T10:00:05Z"),
      mk("a", 2, "2026-06-09T10:00:01Z"),
    ];
    const { ranking } = computeFinalStandings(players);
    // a entrou antes → aparece primeiro mesmo com mesmo score
    expect(ranking.map((p) => p.id)).toEqual(["a", "b"]);
  });

  it("lista vazia: sem campeões, topScore 0", () => {
    const { ranking, champions, topScore } = computeFinalStandings([]);
    expect(ranking).toEqual([]);
    expect(champions).toEqual([]);
    expect(topScore).toBe(0);
  });

  it("todos com score 0: topScore 0 (a UI trata como 'ninguém pontuou')", () => {
    const players = [mk("a", 0), mk("b", 0)];
    const { topScore, champions } = computeFinalStandings(players);
    expect(topScore).toBe(0);
    // computeFinalStandings ainda retorna os dois como 'topo'; a decisão de não
    // anunciar vitória com 0 ponto é da UI (GameOver.hasWinner).
    expect(champions.map((c) => c.id).sort()).toEqual(["a", "b"]);
  });
});
