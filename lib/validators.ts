import { z } from "zod";

import { DEFAULT_TOTAL_ROUNDS, ROUND_OPTIONS } from "@/lib/game-config";
import { isValidRoomCode, ROOM_CODE_LENGTH } from "@/lib/room-code";

/**
 * Schemas Zod para validar inputs de Server Actions (NUNCA confiar no client — TM-001).
 * Toda mutação valida o input contra um destes schemas antes de tocar o banco.
 */

/** Limites de domínio (centralizados — evita magic number espalhado). */
export const PLAYER_NAME_MIN = 1;
export const PLAYER_NAME_MAX = 30;

/**
 * Número finito real (rejeita NaN, Infinity, -Infinity).
 * `z.number()` já barra NaN; `.finite()` barra os infinitos.
 */
const finiteNumber = z.number().finite();

/** Nome do jogador: trim, não-vazio, até 30 chars. */
const playerName = z
  .string()
  .trim()
  .min(PLAYER_NAME_MIN, "Informe um nome.")
  .max(PLAYER_NAME_MAX, `Nome deve ter no máximo ${PLAYER_NAME_MAX} caracteres.`);

/** Código de sala validado pela regra única de domínio (`isValidRoomCode`). */
const roomCode = z
  .string()
  .length(ROOM_CODE_LENGTH)
  .refine(isValidRoomCode, "Código de sala inválido.");

/**
 * Nº de rodadas escolhido pelo host. Deve ser uma das ROUND_OPTIONS (3|5|10).
 * Construído como union de literais a partir da constante única de verdade —
 * se ROUND_OPTIONS mudar, este schema acompanha automaticamente. Default e
 * coerce para int garantem robustez se a UI mandar string/ausência.
 *
 * z.literal aceita só valores literais; mapeamos cada opção e montamos a union.
 * Para 1 elemento, z.union exige ≥2, então tratamos o caso geral com refine.
 */
const totalRounds = z
  .number()
  .int()
  .refine(
    (n): n is number => (ROUND_OPTIONS as readonly number[]).includes(n),
    `Escolha um número de rodadas válido (${ROUND_OPTIONS.join(", ")}).`,
  )
  .default(DEFAULT_TOTAL_ROUNDS);

/**
 * Criar sala (M3 — o host também joga): o host informa o NOME com que vai jogar
 * e escolhe QUANTAS rodadas (totalRounds ∈ ROUND_OPTIONS — PB-005). A sala já
 * nasce com o host como player e com o alvo de rodadas gravado.
 */
export const createRoomSchema = z.object({
  name: playerName,
  totalRounds,
});

/** Entrar na sala: código + nome do jogador. */
export const joinRoomSchema = z.object({
  code: roomCode,
  name: playerName,
});

/**
 * Iniciar rodada (PIVOT PB-003): host NÃO digita mais pergunta/resposta — o
 * servidor sorteia uma pergunta do banco. O input é vazio; mantido como objeto
 * (ou undefined) para preservar a assinatura de validação das actions.
 */
export const startRoundSchema = z.object({}).optional().default({});

/** Submeter palpite: valor numérico finito. */
export const submitGuessSchema = z.object({
  value: finiteNumber,
});

export type CreateRoomInput = z.infer<typeof createRoomSchema>;
export type JoinRoomInput = z.infer<typeof joinRoomSchema>;
export type StartRoundInput = z.infer<typeof startRoundSchema>;
// (startRoundSchema é vazio no pivot — input não carrega mais question/answer.)
export type SubmitGuessInput = z.infer<typeof submitGuessSchema>;
