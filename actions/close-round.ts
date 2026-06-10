"use server";

import { getClientId } from "@/lib/identity";
import { settleRound } from "@/lib/round-settlement";
import { createServiceClient } from "@/lib/supabase/server";

import { ActionResult, fail, MESSAGES, ok } from "./result";

export interface CloseRoundData {
  /** Id do jogador vencedor, ou null se ninguém pontuou (todos ultrapassaram / sem palpites). */
  winnerId: string | null;
  /** Pontos atribuídos ao vencedor (0 quando não há vencedor). */
  points: number;
  /**
   * true quando ESTA chamada perdeu a corrida (a rodada já estava fechada):
   * no-op idempotente, sem reapuração de score (ADR-002 §5/§6, ADR-005).
   * winnerId fica null pois quem apurou foi outra chamada. O cliente trata como sucesso.
   */
  alreadyClosed: boolean;
}

/**
 * Encerra uma rodada e apura o vencedor. AÇÃO RESTRITA AO HOST.
 *
 * Autorização: client_id do cookie deve igualar rooms.host_id (TM-001). O gate
 * host-only continua AQUI — `settleRound` em si não verifica host (também é
 * chamado por submitGuess no early-close de M1, onde quem dispara é um jogador).
 *
 * A apuração/fechamento atômico+idempotente foi extraída para
 * `lib/round-settlement.settleRound` (ADR-005) e é reusada por closeRound (host),
 * o auto-close aos 0s (Timer) e submitGuess (early close M1). O evento de UPDATE
 * de `rounds` (status -> 'closed') propaga o reveal via Realtime (ADR-001/004).
 */
export async function closeRound(
  roomId: string,
  roundId: string,
): Promise<ActionResult<CloseRoundData>> {
  try {
    const clientId = await getClientId();
    if (!clientId) {
      return fail(MESSAGES.identityMissing);
    }

    const supabase = createServiceClient();

    const { data: room, error: roomError } = await supabase
      .from("rooms")
      .select("id, host_id")
      .eq("id", roomId)
      .maybeSingle();

    if (roomError) {
      console.error("closeRound: falha ao buscar sala", roomError);
      return fail(MESSAGES.internal);
    }
    if (!room) {
      return fail(MESSAGES.roomNotFound);
    }
    if (room.host_id !== clientId) {
      return fail(MESSAGES.notHost);
    }

    const result = await settleRound(roomId, roundId);

    return ok({
      winnerId: result.winnerId,
      points: result.points,
      alreadyClosed: result.alreadyClosed,
    });
  } catch (err) {
    console.error("closeRound: erro inesperado", err);
    return fail<CloseRoundData>(MESSAGES.internal);
  }
}
