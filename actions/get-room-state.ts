"use server";

import { createServiceClient } from "@/lib/supabase/server";

import { ActionResult, fail, MESSAGES, ok } from "./result";

export interface PlayerView {
  id: string;
  name: string;
  score: number;
}

export interface RevealedGuess {
  playerId: string;
  value: number;
  submittedAt: string;
}

export interface CurrentRoundView {
  id: string;
  question: string;
  status: "open" | "closed";
  /**
   * Resposta correta. Exposta APENAS quando a rodada está 'closed' (reveal),
   * para TODOS — host incluso (M3: o host também joga e NÃO vê a resposta
   * antes). Enquanto 'open' fica SEMPRE null: a resposta nunca chega a nenhum
   * client antes do reveal (anti-cheat — ADR-003).
   */
  correctAnswer: number | null;
  /**
   * Instante absoluto de término (ISO) — fonte do timer no cliente (ADR-002).
   * null em rodadas legadas sem timer.
   */
  endsAt: string | null;
  /** Duração total da rodada em segundos (para o clamp do timer). */
  duration: number;
  /** Quantos jogadores já enviaram palpite (alimenta "X de Y enviaram"). */
  guessCount: number;
  /**
   * Palpites completos — APENAS quando a rodada está 'closed'.
   * Enquanto 'open', array vazio (anti-cheat D3): o client jamais recebe valores.
   */
  guesses: RevealedGuess[];
}

export interface RoomState {
  room: {
    id: string;
    code: string;
    status: string;
    /** Alvo de rodadas escolhido pelo host (3|5|10 — PB-005). */
    totalRounds: number;
  };
  players: PlayerView[];
  currentRound: CurrentRoundView | null;
  /** Nº de rodadas já jogadas (apuradas — status 'closed'). Alimenta "Rodada N de M". */
  roundsPlayed: number;
  /**
   * true quando a sala está 'finished' (atingiu o alvo de rodadas OU o banco de
   * perguntas esgotou — PB-005/ADR-006). Dispara a tela de campeão em ambos os
   * clients. Quando true, `players` já é o RANKING FINAL ordenado por score desc.
   */
  isFinished: boolean;
}

/**
 * Leitura agregada do estado da sala, server-side, para alimentar as telas da Etapa 5.
 *
 * POR QUE service client (bypassa RLS) e não o client anon:
 *   O contador "X de Y enviaram" durante a rodada 'open' depende de CONTAR linhas
 *   em `guesses` — mas a política RLS (D3 / TM-001) BLOQUEIA leitura de guesses
 *   enquanto a rodada está 'open' (anti-cheat). Logo o client NÃO consegue ler nem
 *   contar esses palpites. A contagem precisa vir do servidor, com service role,
 *   que retorna SÓ o número agregado — nunca os valores individuais enquanto 'open'.
 *
 * Garantia de anti-cheat preservada: enquanto 'open' devolvemos apenas `guessCount`
 * (e `correctAnswer = null`); valores e resposta só aparecem quando 'closed'. O
 * client recebe exatamente o que pode ver — o filtro acontece aqui, no servidor,
 * não na RLS.
 *
 * M3 (reverte parte do ADR-003/PB-003): o host agora TAMBÉM joga e NÃO vê mais a
 * resposta antecipadamente. Removida a flag `isHost` — a resposta correta é
 * revelada apenas quando 'closed', igual para host e jogadores. A coluna
 * correct_answer segue protegida por GRANT (ADR-003); o reveal continua sendo
 * filtrado aqui no servidor.
 *
 * Esta é uma action de LEITURA: não muta nada.
 */
export async function getRoomState(
  code: string,
): Promise<ActionResult<RoomState>> {
  try {
    const supabase = createServiceClient();

    const { data: room, error: roomError } = await supabase
      .from("rooms")
      .select("id, code, status, total_rounds")
      .eq("code", code)
      .maybeSingle();

    if (roomError) {
      console.error("getRoomState: falha ao buscar sala", roomError);
      return fail(MESSAGES.internal);
    }
    if (!room) {
      return fail(MESSAGES.roomNotFound);
    }

    const { data: players, error: playersError } = await supabase
      .from("players")
      .select("id, name, score")
      .eq("room_id", room.id)
      .order("score", { ascending: false })
      .order("joined_at", { ascending: true });

    if (playersError) {
      console.error("getRoomState: falha ao buscar jogadores", playersError);
      return fail(MESSAGES.internal);
    }

    // Nº de rodadas já jogadas (apuradas) — alimenta "Rodada N de M" e a checagem
    // de fim de jogo no client. PB-005.
    const { count: roundsPlayedCount, error: playedError } = await supabase
      .from("rounds")
      .select("id", { count: "exact", head: true })
      .eq("room_id", room.id)
      .eq("status", "closed");

    if (playedError) {
      console.error("getRoomState: falha ao contar rodadas jogadas", playedError);
      return fail(MESSAGES.internal);
    }

    const roundsPlayed = roundsPlayedCount ?? 0;
    const isFinished = room.status === "finished";

    // Rodada mais recente da sala (no máximo uma 'open' por vez — D5).
    const { data: round, error: roundError } = await supabase
      .from("rounds")
      .select("id, question, status, correct_answer, created_at, ends_at, duration_seconds, guess_count")
      .eq("room_id", room.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (roundError) {
      console.error("getRoomState: falha ao buscar rodada", roundError);
      return fail(MESSAGES.internal);
    }

    let currentRound: CurrentRoundView | null = null;

    if (round) {
      const isClosed = round.status === "closed";

      if (isClosed) {
        const { data: guesses, error: guessesError } = await supabase
          .from("guesses")
          .select("player_id, value, submitted_at")
          .eq("round_id", round.id);

        if (guessesError) {
          console.error("getRoomState: falha ao carregar palpites", guessesError);
          return fail(MESSAGES.internal);
        }

        currentRound = {
          id: round.id,
          question: round.question,
          status: "closed",
          correctAnswer: round.correct_answer,
          endsAt: round.ends_at,
          duration: round.duration_seconds,
          guessCount: guesses?.length ?? 0,
          guesses: (guesses ?? []).map((g) => ({
            playerId: g.player_id,
            value: g.value,
            submittedAt: g.submitted_at,
          })),
        };
      } else {
        // 'open': só a CONTAGEM. Nem valores, nem resposta correta.
        // ADR-004: o contador vem da coluna desnormalizada `rounds.guess_count`
        // (incrementada por submit-guess), não de count(guesses). É essa coluna
        // que o Realtime entrega (evento de UPDATE de rounds) ao host — guesses
        // segue oculto por RLS enquanto 'open'.
        currentRound = {
          id: round.id,
          question: round.question,
          status: "open",
          // M3: ninguém vê a resposta enquanto 'open' — nem o host (ele joga).
          correctAnswer: null,
          endsAt: round.ends_at,
          duration: round.duration_seconds,
          guessCount: round.guess_count,
          guesses: [],
        };
      }
    }

    return ok({
      room: {
        id: room.id,
        code: room.code,
        status: room.status,
        totalRounds: room.total_rounds,
      },
      players: players ?? [],
      currentRound,
      roundsPlayed,
      isFinished,
    });
  } catch (err) {
    console.error("getRoomState: erro inesperado", err);
    return fail<RoomState>(MESSAGES.internal);
  }
}
