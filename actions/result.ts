/**
 * Tipo de retorno padrão das Server Actions — formato discriminated-result
 * (project-profile → api.error_format = "discriminated-result").
 *
 *   { ok: true, data }  — sucesso, com payload tipado.
 *   { ok: false, error } — falha, com mensagem pt-BR para o usuário (sem stack vazada).
 *
 * Mantém o client simples: basta checar `res.ok`. Nunca lançamos exceção
 * através da fronteira da action — toda falha esperada vira `{ ok: false }`.
 */
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail<T = never>(error: string): ActionResult<T> {
  return { ok: false, error };
}

/**
 * Famílias de erro que atravessam a fronteira da action (wisdom/error-handling).
 * Não expomos código HTTP no MVP (Server Actions não são REST), mas a semântica
 * orienta a mensagem ao usuário e o tratamento no client.
 */
export const ERROR = {
  NOT_FOUND: "not-found",
  UNAUTHORIZED: "unauthorized",
  BUSINESS_RULE: "business-rule",
  INTERNAL: "internal",
} as const;

/**
 * Mensagens pt-BR padronizadas. Mensagem inclui contexto (qual recurso/regra),
 * NUNCA stack trace nem detalhe interno do Supabase.
 */
export const MESSAGES = {
  roomNotFound: "Sala não encontrada. Confira o código e tente novamente.",
  roundNotFound: "Nenhuma rodada ativa encontrada para esta sala.",
  playerNotFound: "Você ainda não entrou nesta sala.",
  notHost: "Apenas o anfitrião da sala pode fazer isso.",
  roundClosed: "A rodada já foi encerrada — não é possível enviar palpite.",
  roundExpired: "Tempo esgotado.",
  noOpenRound: "Não há rodada aberta nesta sala.",
  noQuestionsLeft: "Acabaram as perguntas desta sala.",
  gameFinished: "O jogo já terminou. Veja o ranking final ou crie uma nova sala.",
  codeGenFailed:
    "Não foi possível gerar um código de sala único. Tente novamente.",
  identityMissing: "Sessão não identificada. Recarregue a página e tente de novo.",
  internal: "Ocorreu um erro inesperado. Tente novamente em instantes.",
} as const;
