import { describe, expect, it } from "vitest";

import {
  generateRoomCode,
  isValidRoomCode,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
} from "@/lib/room-code";

const AMBIGUOUS = ["0", "O", "1", "I"];

describe("ROOM_CODE_ALPHABET", () => {
  it("não contém caracteres ambíguos (0, O, 1, I)", () => {
    for (const char of AMBIGUOUS) {
      expect(ROOM_CODE_ALPHABET).not.toContain(char);
    }
  });

  it("não tem caracteres repetidos", () => {
    const unique = new Set(ROOM_CODE_ALPHABET.split(""));
    expect(unique.size).toBe(ROOM_CODE_ALPHABET.length);
  });
});

describe("generateRoomCode", () => {
  it("gera código com exatamente 6 caracteres", () => {
    expect(generateRoomCode()).toHaveLength(ROOM_CODE_LENGTH);
  });

  it("gera código usando apenas caracteres do alfabeto", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateRoomCode();
      for (const char of code) {
        expect(ROOM_CODE_ALPHABET).toContain(char);
      }
    }
  });

  it("nunca produz caracteres ambíguos", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateRoomCode();
      for (const char of AMBIGUOUS) {
        expect(code).not.toContain(char);
      }
    }
  });

  it("produz aleatoriedade razoável (não repete sempre o mesmo código)", () => {
    const codes = new Set<string>();
    for (let i = 0; i < 100; i++) {
      codes.add(generateRoomCode());
    }
    // Com 32^6 combinações, 100 amostras devem ser quase todas distintas.
    expect(codes.size).toBeGreaterThan(90);
  });
});

describe("isValidRoomCode", () => {
  it("aceita um código gerado pela própria função", () => {
    expect(isValidRoomCode(generateRoomCode())).toBe(true);
  });

  it("aceita código válido literal", () => {
    expect(isValidRoomCode("ABC234")).toBe(true);
  });

  it("rejeita comprimento errado (curto e longo)", () => {
    expect(isValidRoomCode("ABC23")).toBe(false);
    expect(isValidRoomCode("ABC2345")).toBe(false);
  });

  it("rejeita string vazia", () => {
    expect(isValidRoomCode("")).toBe(false);
  });

  it("rejeita caractere ambíguo (0, O, 1, I)", () => {
    expect(isValidRoomCode("ABC230")).toBe(false);
    expect(isValidRoomCode("ABCO23")).toBe(false);
    expect(isValidRoomCode("ABC231")).toBe(false);
    expect(isValidRoomCode("ABCI23")).toBe(false);
  });

  it("rejeita minúsculas", () => {
    expect(isValidRoomCode("abc234")).toBe(false);
  });

  it("rejeita caractere fora do alfabeto", () => {
    expect(isValidRoomCode("ABC-23")).toBe(false);
  });
});
