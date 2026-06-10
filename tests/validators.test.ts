import { describe, expect, it } from "vitest";

import {
  createRoomSchema,
  joinRoomSchema,
  startRoundSchema,
  submitGuessSchema,
} from "@/lib/validators";

describe("createRoomSchema (M3 — o host também joga)", () => {
  it("aceita name válido do host", () => {
    expect(createRoomSchema.safeParse({ name: "Filipe" }).success).toBe(true);
  });

  it("faz trim no name", () => {
    const result = createRoomSchema.safeParse({ name: "  Filipe  " });
    expect(result.success && result.data.name).toBe("Filipe");
  });

  it("rejeita objeto vazio (nome agora é obrigatório)", () => {
    expect(createRoomSchema.safeParse({}).success).toBe(false);
  });

  it("rejeita name vazio / só espaços", () => {
    expect(createRoomSchema.safeParse({ name: "   " }).success).toBe(false);
  });

  it("rejeita name acima de 30 caracteres", () => {
    expect(createRoomSchema.safeParse({ name: "a".repeat(31) }).success).toBe(false);
  });

  it("aplica default de 5 rodadas quando totalRounds é omitido (PB-005)", () => {
    const result = createRoomSchema.safeParse({ name: "Filipe" });
    expect(result.success && result.data.totalRounds).toBe(5);
  });

  it.each([3, 5, 10])("aceita totalRounds válido %i", (n) => {
    expect(
      createRoomSchema.safeParse({ name: "Filipe", totalRounds: n }).success,
    ).toBe(true);
  });

  it.each([1, 2, 4, 7, 11, 0, -3])("rejeita totalRounds inválido %i", (n) => {
    expect(
      createRoomSchema.safeParse({ name: "Filipe", totalRounds: n }).success,
    ).toBe(false);
  });

  it("rejeita totalRounds não inteiro", () => {
    expect(
      createRoomSchema.safeParse({ name: "Filipe", totalRounds: 3.5 }).success,
    ).toBe(false);
  });
});

describe("joinRoomSchema", () => {
  it("aceita code válido + name válido", () => {
    const result = joinRoomSchema.safeParse({ code: "ABC234", name: "Ana" });
    expect(result.success).toBe(true);
  });

  it("faz trim no name", () => {
    const result = joinRoomSchema.safeParse({ code: "ABC234", name: "  Ana  " });
    expect(result.success && result.data.name).toBe("Ana");
  });

  it("rejeita code com caractere ambíguo", () => {
    expect(joinRoomSchema.safeParse({ code: "ABC230", name: "Ana" }).success).toBe(
      false,
    );
  });

  it("rejeita code com comprimento errado", () => {
    expect(joinRoomSchema.safeParse({ code: "ABC23", name: "Ana" }).success).toBe(
      false,
    );
  });

  it("rejeita name vazio", () => {
    expect(joinRoomSchema.safeParse({ code: "ABC234", name: "" }).success).toBe(
      false,
    );
  });

  it("rejeita name acima de 30 caracteres", () => {
    const longName = "a".repeat(31);
    expect(
      joinRoomSchema.safeParse({ code: "ABC234", name: longName }).success,
    ).toBe(false);
  });
});

describe("startRoundSchema (pivot PB-003 — input vazio)", () => {
  it("aceita objeto vazio: host não digita mais pergunta/resposta", () => {
    expect(startRoundSchema.safeParse({}).success).toBe(true);
  });

  it("aceita undefined (default {})", () => {
    expect(startRoundSchema.safeParse(undefined).success).toBe(true);
  });

  it("ignora pergunta/resposta enviadas no input (não são mais usadas)", () => {
    // O servidor sorteia a pergunta; qualquer payload extra é descartado.
    const result = startRoundSchema.safeParse({ question: "x", correctAnswer: 1 });
    expect(result.success).toBe(true);
  });
});

describe("submitGuessSchema", () => {
  it("aceita valor numérico finito", () => {
    expect(submitGuessSchema.safeParse({ value: 42 }).success).toBe(true);
  });

  it("rejeita NaN", () => {
    expect(submitGuessSchema.safeParse({ value: NaN }).success).toBe(false);
  });

  it("rejeita Infinity", () => {
    expect(submitGuessSchema.safeParse({ value: Infinity }).success).toBe(false);
  });

  it("rejeita valor não-numérico (string)", () => {
    expect(submitGuessSchema.safeParse({ value: "42" }).success).toBe(false);
  });
});
