import { describe, expect, it } from "vitest";

import {
  filterUnusedQuestions,
  formatQuestionSnapshot,
  pickQuestion,
  type QuestionCandidate,
} from "@/lib/question-pick";

function q(id: string, prompt = "P", answer = 1, unit: string | null = null): QuestionCandidate {
  return { id, prompt, answer, unit };
}

describe("filterUnusedQuestions", () => {
  it("remove as perguntas já usadas na sala", () => {
    // Given um banco de 3 e duas já usadas
    const all = [q("a"), q("b"), q("c")];
    // When filtra pelas usadas
    const pool = filterUnusedQuestions(all, ["a", "c"]);
    // Then sobra só a não usada
    expect(pool.map((x) => x.id)).toEqual(["b"]);
  });

  it("ignora ids nulos/undefined na lista de usados", () => {
    const all = [q("a"), q("b")];
    const pool = filterUnusedQuestions(all, [null, undefined, "a"]);
    expect(pool.map((x) => x.id)).toEqual(["b"]);
  });

  it("retorna vazio quando todas foram usadas (banco esgotado p/ sala)", () => {
    const all = [q("a"), q("b")];
    expect(filterUnusedQuestions(all, ["a", "b"])).toEqual([]);
  });

  it("retorna o banco inteiro quando nada foi usado", () => {
    const all = [q("a"), q("b")];
    expect(filterUnusedQuestions(all, []).map((x) => x.id)).toEqual(["a", "b"]);
  });
});

describe("pickQuestion", () => {
  it("retorna null quando o pool está vazio", () => {
    expect(pickQuestion([])).toBeNull();
  });

  it("usa o gerador injetado para escolher de forma determinística", () => {
    const pool = [q("a"), q("b"), q("c")];
    expect(pickQuestion(pool, () => 0)?.id).toBe("a");
    expect(pickQuestion(pool, () => 0.5)?.id).toBe("b");
    expect(pickQuestion(pool, () => 0.99)?.id).toBe("c");
  });

  it("faz clamp defensivo se rnd() retornar 1 (não estoura índice)", () => {
    const pool = [q("a"), q("b")];
    expect(pickQuestion(pool, () => 1)?.id).toBe("b");
  });
});

describe("formatQuestionSnapshot", () => {
  it("anexa a unidade entre parênteses quando há", () => {
    expect(formatQuestionSnapshot({ prompt: "Pop. do Brasil?", unit: "milhões" })).toBe(
      "Pop. do Brasil? (milhões)",
    );
  });

  it("mantém o enunciado puro quando não há unidade", () => {
    expect(formatQuestionSnapshot({ prompt: "Em que ano?", unit: null })).toBe(
      "Em que ano?",
    );
  });
});
