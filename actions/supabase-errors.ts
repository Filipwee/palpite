/**
 * Helpers PUROS de interpretação de erros do Supabase/PostgREST.
 *
 * Isolados de propósito: são lógica determinística (olham um `code` string),
 * sem I/O, então podem ser testados sem mockar o Supabase inteiro
 * (estratégia de teste da Etapa 4 — ver tests/supabase-errors.test.ts).
 *
 * O cliente do Supabase devolve, em erro, um objeto com a propriedade `code`
 * que carrega o SQLSTATE do Postgres. Os que nos interessam:
 *  - 23505 → unique_violation (ex.: colisão de rooms.code, ou upsert sem onConflict)
 */

/** SQLSTATE do Postgres para violação de constraint UNIQUE. */
export const PG_UNIQUE_VIOLATION = "23505";

/** Forma mínima de um erro do PostgREST que nos interessa (tem `code`). */
export interface PostgrestLikeError {
  code?: string | null;
}

/**
 * `true` se o erro representa violação de constraint UNIQUE (23505).
 * Usado para detectar colisão de código de sala e disparar retry.
 */
export function isUniqueViolation(
  error: PostgrestLikeError | null | undefined,
): boolean {
  return error?.code === PG_UNIQUE_VIOLATION;
}
