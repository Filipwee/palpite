"use server";

import { getClientId } from "@/lib/identity";
import { settleRound } from "@/lib/round-settlement";
import { allPlayersGuessed } from "@/lib/scoring";
import { createServiceClient } from "@/lib/supabase/server";
import { submitGuessSchema } from "@/lib/validators";

import { ActionResult, fail, MESSAGES, ok } from "./result";

/**
 * Submete (ou reenvia) o palpite do jogador atual numa rodada.
 *
 * - Valida { value } com submitGuessSchema (número finito; rejeita NaN/Infinity).
 * - Resolve o player do client_id (cookie) DENTRO da sala — o jogador precisa
 *   ter entrado antes (playerNotFound caso contrário). O id vem do cookie, não
 *   do corpo (TM-001).
 * - Exige rodada 'open' (business-rule se 'closed') — não se aceita palpite após
 *   o encerramento.
 * - Upsert por (round_id, player_id): reenvio sobrescreve o valor anterior
 *   (D4: 1 palpite por jogador por rodada). submitted_at é renovado no upsert
 *   para refletir o último envio (desempate usa o envio efetivo).
 */
export async function submitGuess(
  roomId: string,
  roundId: string,
  input: unknown,
): Promise<ActionResult<null>> {
  const parsed = submitGuessSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Palpite inválido.");
  }

  try {
    const clientId = await getClientId();
    if (!clientId) {
      return fail(MESSAGES.identityMissing);
    }

    const supabase = createServiceClient();

    // Rodada precisa existir, pertencer à sala e estar aberta.
    const { data: round, error: roundError } = await supabase
      .from("rounds")
      .select("id, status, room_id, ends_at, guess_count")
      .eq("id", roundId)
      .eq("room_id", roomId)
      .maybeSingle();

    if (roundError) {
      console.error("submitGuess: falha ao buscar rodada", roundError);
      return fail(MESSAGES.internal);
    }
    if (!round) {
      return fail(MESSAGES.roundNotFound);
    }
    if (round.status !== "open") {
      return fail(MESSAGES.roundClosed);
    }

    // ADR-002 §4: anti-cheat de tempo server-side. Mesmo com a UI atrasada ou
    // latência, palpite após o prazo é REJEITADO — regra de negócio, não erro
    // de input. ends_at null = rodada legada sem timer (não expira).
    if (round.ends_at && new Date(round.ends_at).getTime() <= Date.now()) {
      return fail(MESSAGES.roundExpired);
    }

    // Jogador precisa ter entrado nesta sala.
    const { data: player, error: playerError } = await supabase
      .from("players")
      .select("id")
      .eq("room_id", roomId)
      .eq("client_id", clientId)
      .maybeSingle();

    if (playerError) {
      console.error("submitGuess: falha ao buscar jogador", playerError);
      return fail(MESSAGES.internal);
    }
    if (!player) {
      return fail(MESSAGES.playerNotFound);
    }

    // ADR-004: o contador `rounds.guess_count` só incrementa na PRIMEIRA vez que
    // este jogador envia nesta rodada (reenvio é upsert e NÃO conta de novo). Por
    // isso checamos a existência ANTES do upsert. Mantém "X de Y" = nº de jogadores
    // distintos que enviaram. O contador alimenta o Realtime do host: como `guesses`
    // fica oculto por RLS enquanto 'open', o evento de UPDATE de `rounds` (guess_count)
    // é o único sinal entregue ao client — sem expor nenhum palpite.
    const { data: existing, error: existingError } = await supabase
      .from("guesses")
      .select("id")
      .eq("round_id", roundId)
      .eq("player_id", player.id)
      .maybeSingle();

    if (existingError) {
      console.error("submitGuess: falha ao checar palpite existente", existingError);
      return fail(MESSAGES.internal);
    }

    const isFirstSubmission = existing == null;

    const { error: guessError } = await supabase.from("guesses").upsert(
      {
        round_id: roundId,
        player_id: player.id,
        value: parsed.data.value,
        submitted_at: new Date().toISOString(),
      },
      { onConflict: "round_id,player_id" },
    );

    if (guessError) {
      console.error("submitGuess: falha no upsert do palpite", guessError);
      return fail(MESSAGES.internal);
    }

    // Incrementa o contador desnormalizado apenas em envio novo. Falha aqui não
    // invalida o palpite (já persistido) — logamos e seguimos; o contador é
    // derivável de get-room-state em 'closed', então é uma degradação tolerável.
    if (isFirstSubmission) {
      const newGuessCount = round.guess_count + 1;
      const { error: countError } = await supabase
        .from("rounds")
        .update({ guess_count: newGuessCount })
        .eq("id", roundId);

      if (countError) {
        console.error("submitGuess: falha ao incrementar guess_count", countError);
      }

      // M1 (ADR-005): encerramento antecipado quando TODOS palpitaram. Conta os
      // jogadores da sala NO MOMENTO do submit (jogador que entra depois aumenta
      // o denominador — esperado). Se o nº de palpites distintos alcançou o nº de
      // jogadores, fecha a rodada de forma AUTORITATIVA no servidor, antes do
      // timer. settleRound é atômico + idempotente: se o auto-close do host
      // disparar na mesma janela, um dos dois perde a corrida sem double-scoring.
      // O evento de UPDATE de rounds (status->closed) propaga o reveal via
      // Realtime. Conta o host também — ele é player (M3).
      if (!countError) {
        const { count: playerCount, error: playerCountError } = await supabase
          .from("players")
          .select("id", { count: "exact", head: true })
          .eq("room_id", roomId);

        if (playerCountError) {
          console.error("submitGuess: falha ao contar jogadores", playerCountError);
        } else if (allPlayersGuessed(newGuessCount, playerCount ?? 0)) {
          try {
            await settleRound(roomId, roundId);
          } catch (settleErr) {
            // Falha no early-close não invalida o palpite (já persistido). O host
            // ainda pode encerrar manualmente / o auto-close aos 0s cobre o caso.
            console.error("submitGuess: falha no early-close (settleRound)", settleErr);
          }
        }
      }
    }

    return ok(null);
  } catch (err) {
    console.error("submitGuess: erro inesperado", err);
    return fail<null>(MESSAGES.internal);
  }
}
