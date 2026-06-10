import { describe, expect, it } from "vitest";

import {
  isUniqueViolation,
  PG_UNIQUE_VIOLATION,
} from "@/actions/supabase-errors";

/**
 * Testa o helper PURO de interpretação de erro do Supabase.
 *
 * ESTRATÉGIA DE TESTE DA ETAPA 4 (ver tests/README-strategy.md):
 * só a lógica determinística e isolável é unit-testada aqui — não mockamos o
 * client do Supabase (isso testaria o mock, não o comportamento). O caminho
 * de I/O das Server Actions é validado por smoke E2E manual contra um Supabase
 * real (cloud ou `supabase start`), ainda pendente de provisionamento.
 */
describe("isUniqueViolation", () => {
  it("retorna true para o SQLSTATE 23505 (unique_violation)", () => {
    // Given um erro de violação de unique
    const error = { code: PG_UNIQUE_VIOLATION };
    // When / Then
    expect(isUniqueViolation(error)).toBe(true);
  });

  it("retorna false para outro código de erro", () => {
    expect(isUniqueViolation({ code: "23503" })).toBe(false); // foreign_key_violation
  });

  it("retorna false quando o erro não tem code", () => {
    expect(isUniqueViolation({})).toBe(false);
  });

  it("retorna false para null", () => {
    expect(isUniqueViolation(null)).toBe(false);
  });

  it("retorna false para undefined", () => {
    expect(isUniqueViolation(undefined)).toBe(false);
  });

  it("PG_UNIQUE_VIOLATION é exatamente o SQLSTATE 23505", () => {
    expect(PG_UNIQUE_VIOLATION).toBe("23505");
  });
});
