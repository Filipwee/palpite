import { isGameFinished } from "@/lib/game-config";
import { computeRoundWinner } from "@/lib/scoring";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * Apuração + fechamento de uma rodada — função COMPARTILHADA (ADR-005).
 *
 * Vive fora de qualquer arquivo 'use server' (memória do projeto: arquivos
 * 'use server' só exportam funções async; helpers compartilhados ficam em lib/).
 * É importada por TODOS os três caminhos que fecham uma rodada:
 *   - closeRound  (host clica "Encerrar agora" / auto-close do Timer aos 0s)
 *   - submitGuess (M1: early close quando todos os jogadores já palpitaram)
 *
 * GARANTIAS:
 *  - ATÔMICA + IDEMPOTENTE: o fechamento é um UPDATE condicional
 *    `... WHERE id=? AND status='open'` retornando as linhas afetadas. Só a
 *    chamada que afeta 1 linha "ganha a corrida" e apura/incrementa o score.
 *    Chamadas concorrentes (auto-close + clique manual + early close de dois
 *    submits simultâneos) veem 0 linhas e retornam no-op `alreadyClosed: true`.
 *    Sem double-scoring, sem lock explícito.
 *  - O evento de UPDATE de `rounds` (status -> 'closed') propaga o reveal via
 *    Realtime (ADR-001/ADR-004) para host e jogadores.
 *
 * Função SERVER-ONLY (usa service client). NÃO é uma Server Action — é um helper
 * chamado de dentro das actions.
 */

export interface SettleRoundResult {
  /** Id do jogador vencedor, ou null se ninguém pontuou / esta chamada perdeu a corrida. */
  winnerId: string | null;
  /** Pontos atribuídos ao vencedor (0 quando não há vencedor). */
  points: number;
  /**
   * true quando ESTA chamada não fechou a rodada (já estava 'closed'): no-op
   * idempotente, sem reapuração de score. winnerId fica null pois quem apurou
   * foi outra chamada. O chamador trata como sucesso.
   */
  alreadyClosed: boolean;
}

const NO_WINNER: Omit<SettleRoundResult, "alreadyClosed"> = {
  winnerId: null,
  points: 0,
};

/**
 * Encerra a rodada `roundId` (se ainda aberta), apura o vencedor pela regra
 * "Preço Certo" (lib/scoring — D4), incrementa o score do vencedor e move a
 * sala para 'reveal'. Idempotente sob concorrência (ver doc acima).
 *
 * @param roomId  sala dona da rodada (move rooms.status -> 'reveal' ao fechar)
 * @param roundId rodada a fechar
 * @returns resultado da apuração, ou `alreadyClosed:true` se perdeu a corrida.
 * @throws lança em falha de I/O do banco — o chamador (action) captura e
 *   converte para o ActionResult de erro.
 */
export async function settleRound(
  roomId: string,
  roundId: string,
): Promise<SettleRoundResult> {
  const supabase = createServiceClient();

  // Ganhar a corrida do fechamento ATOMICAMENTE antes de apurar.
  const { data: closedRows, error: closeError } = await supabase
    .from("rounds")
    .update({ status: "closed" })
    .eq("id", roundId)
    .eq("room_id", roomId)
    .eq("status", "open")
    .select("id, correct_answer");

  if (closeError) {
    throw new Error(`settleRound: falha ao fechar rodada (condicional): ${closeError.message}`);
  }

  // Perdeu a corrida (já estava fechada): no-op idempotente, sem reapuração.
  const closedRound = closedRows?.[0];
  if (!closedRound) {
    return { ...NO_WINNER, alreadyClosed: true };
  }

  const correctAnswer = closedRound.correct_answer;

  // Ganhou a corrida: lê os palpites e apura o vencedor.
  const { data: guesses, error: guessesError } = await supabase
    .from("guesses")
    .select("player_id, value, submitted_at")
    .eq("round_id", roundId);

  if (guessesError) {
    throw new Error(`settleRound: falha ao carregar palpites: ${guessesError.message}`);
  }

  const result = computeRoundWinner(
    (guesses ?? []).map((g) => ({
      playerId: g.player_id,
      value: g.value,
      submittedAt: g.submitted_at,
    })),
    correctAnswer,
  );

  // Incrementa o score do vencedor (se houver).
  if (result.winnerId) {
    const { data: winner, error: winnerError } = await supabase
      .from("players")
      .select("score")
      .eq("id", result.winnerId)
      .single();

    if (winnerError || !winner) {
      throw new Error(
        `settleRound: falha ao ler score do vencedor: ${winnerError?.message ?? "não encontrado"}`,
      );
    }

    const { error: scoreError } = await supabase
      .from("players")
      .update({ score: winner.score + result.points })
      .eq("id", result.winnerId);

    if (scoreError) {
      throw new Error(`settleRound: falha ao atualizar score: ${scoreError.message}`);
    }
  }

  // ---------------------------------------------------------------------------
  // FIM DE JOGO (PB-005 / ADR-006): se esta rodada que acabou de fechar foi a
  // ÚLTIMA do alvo, a sala vai para 'finished' (tela de campeão) em vez de
  // 'reveal'. Caso contrário, 'reveal' normal (aguarda nova rodada).
  //
  // Idempotência: SÓ a chamada que ganhou a corrida do fechamento chega aqui
  // (closedRound != null acima), então a transição de status acontece uma única
  // vez por rodada — sem risco de marcar finished duas vezes. A contagem de
  // 'closed' INCLUI esta rodada (já a fechamos atomicamente antes deste ponto).
  // ---------------------------------------------------------------------------
  const { data: roomCfg, error: roomCfgError } = await supabase
    .from("rooms")
    .select("total_rounds")
    .eq("id", roomId)
    .single();

  if (roomCfgError || !roomCfg) {
    throw new Error(
      `settleRound: falha ao ler total_rounds da sala: ${roomCfgError?.message ?? "não encontrada"}`,
    );
  }

  const { count: closedCount, error: closedCountError } = await supabase
    .from("rounds")
    .select("id", { count: "exact", head: true })
    .eq("room_id", roomId)
    .eq("status", "closed");

  if (closedCountError) {
    throw new Error(`settleRound: falha ao contar rodadas fechadas: ${closedCountError.message}`);
  }

  // isGameFinished é pura (lib/game-config) — testável sem I/O.
  const finished = isGameFinished(closedCount ?? 0, roomCfg.total_rounds);
  const nextStatus = finished ? "finished" : "reveal";

  const { error: roomStatusError } = await supabase
    .from("rooms")
    .update({ status: nextStatus })
    .eq("id", roomId);

  if (roomStatusError) {
    throw new Error(`settleRound: falha ao atualizar status da sala: ${roomStatusError.message}`);
  }

  return {
    winnerId: result.winnerId,
    points: result.points,
    alreadyClosed: false,
  };
}
