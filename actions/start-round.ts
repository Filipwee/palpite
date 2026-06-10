"use server";

import { isGameFinished } from "@/lib/game-config";
import { getClientId } from "@/lib/identity";
import {
  filterUnusedQuestions,
  formatQuestionSnapshot,
  pickQuestion,
} from "@/lib/question-pick";
import { DURATION_SECONDS } from "@/lib/round-timer";
import { createServiceClient } from "@/lib/supabase/server";
import { startRoundSchema } from "@/lib/validators";

import { ActionResult, fail, MESSAGES, ok } from "./result";

export interface StartRoundData {
  roundId: string;
}

/**
 * Inicia uma nova rodada numa sala. AÇÃO RESTRITA AO HOST.
 *
 * Autorização (TM-001 — Spoofing/Tampering): compara o client_id do cookie
 * httpOnly com rooms.host_id. Se não bater → unauthorized. O id NUNCA vem do
 * corpo; só lemos o cookie (getClientId, sem criar — quem chega aqui já é host).
 *
 * Decisão D5 (1 round aberto por vez): antes de abrir a nova rodada, fecha
 * qualquer rodada ainda 'open' da mesma sala. Mantém o invariante de que há,
 * no máximo, uma rodada aberta por sala — simplifica submit-guess/close-round
 * e o contador "X de Y enviaram", que sempre se referem à rodada aberta atual.
 *
 * PIVOT (PB-003): o host NÃO digita mais pergunta/resposta. O servidor SORTEIA
 * uma pergunta do banco `questions` que AINDA NÃO foi usada nesta sala (NOT IN
 * pelos question_id já presentes nos rounds da sala). Se todas já foram usadas,
 * retorna a regra de negócio "Acabaram as perguntas desta sala". O snapshot
 * (question + correct_answer) é gravado no round para histórico; correct_answer
 * fica protegida de anon/authenticated pelo GRANT de coluna (ADR-003).
 *
 * Efeitos: cria round 'open' (com question_id) + move rooms.status -> 'question'.
 */
export async function startRound(
  roomId: string,
  input: unknown,
): Promise<ActionResult<StartRoundData>> {
  const parsed = startRoundSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Dados inválidos.");
  }

  try {
    const clientId = await getClientId();
    if (!clientId) {
      return fail(MESSAGES.identityMissing);
    }

    const supabase = createServiceClient();

    const { data: room, error: roomError } = await supabase
      .from("rooms")
      .select("id, host_id, total_rounds, status")
      .eq("id", roomId)
      .maybeSingle();

    if (roomError) {
      console.error("startRound: falha ao buscar sala", roomError);
      return fail(MESSAGES.internal);
    }
    if (!room) {
      return fail(MESSAGES.roomNotFound);
    }
    if (room.host_id !== clientId) {
      return fail(MESSAGES.notHost);
    }

    // PB-005: defesa contra iniciar rodada num jogo já encerrado. Se a sala já
    // está 'finished' OU o nº de rodadas jogadas (closed) atingiu o alvo, não
    // abre nova rodada — a UI já deve estar na tela de campeão, mas blindamos o
    // servidor (anti-cheat / corrida de cliques).
    const { count: playedCount, error: playedError } = await supabase
      .from("rounds")
      .select("id", { count: "exact", head: true })
      .eq("room_id", roomId)
      .eq("status", "closed");

    if (playedError) {
      console.error("startRound: falha ao contar rodadas jogadas", playedError);
      return fail(MESSAGES.internal);
    }

    if (room.status === "finished" || isGameFinished(playedCount ?? 0, room.total_rounds)) {
      // Garante que o status reflita o fim (idempotente) e sinaliza ao host.
      if (room.status !== "finished") {
        await supabase.from("rooms").update({ status: "finished" }).eq("id", roomId);
      }
      return fail(MESSAGES.gameFinished);
    }

    // D5: fecha qualquer rodada ainda aberta nesta sala.
    const { error: closeError } = await supabase
      .from("rounds")
      .update({ status: "closed" })
      .eq("room_id", roomId)
      .eq("status", "open");

    if (closeError) {
      console.error("startRound: falha ao fechar rodada anterior", closeError);
      return fail(MESSAGES.internal);
    }

    // PIVOT PB-003: sorteia uma pergunta do banco ainda não usada nesta sala.
    // 1) IDs de perguntas já usadas (question_id presente nos rounds da sala).
    const { data: usedRounds, error: usedError } = await supabase
      .from("rounds")
      .select("question_id")
      .eq("room_id", roomId)
      .not("question_id", "is", null);

    if (usedError) {
      console.error("startRound: falha ao listar perguntas usadas", usedError);
      return fail(MESSAGES.internal);
    }

    const usedQuestionIds = (usedRounds ?? []).map((r) => r.question_id);

    // 2) Carrega o banco completo (service_role lê `answer`, coluna protegida de
    //    anon/authenticated pelo GRANT — ADR-003) e filtra/sorteia com lógica PURA.
    const { data: candidates, error: poolError } = await supabase
      .from("questions")
      .select("id, prompt, answer, unit");

    if (poolError) {
      console.error("startRound: falha ao carregar banco de perguntas", poolError);
      return fail(MESSAGES.internal);
    }

    const pool = filterUnusedQuestions(candidates ?? [], usedQuestionIds);
    const picked = pickQuestion(pool);
    if (!picked) {
      // PB-005: o banco esgotou ANTES do alvo de rodadas. Encerrar o jogo
      // GRACIOSAMENTE (tela de campeão), não com o aviso seco "acabaram as
      // perguntas". Marca a sala como 'finished' — o UPDATE propaga via Realtime
      // e leva todos ao ranking final. Idempotente (eq id).
      const { error: finishError } = await supabase
        .from("rooms")
        .update({ status: "finished" })
        .eq("id", roomId);

      if (finishError) {
        console.error("startRound: falha ao finalizar por esgotamento", finishError);
        return fail(MESSAGES.internal);
      }

      return fail(MESSAGES.gameFinished);
    }

    // Snapshot do enunciado com unidade (se houver) — histórico imutável.
    const snapshotQuestion = formatQuestionSnapshot(picked);

    // ADR-002 §2: prazo absoluto = now + duration. Decisão MVP: usar Date.now()
    // do Node (drift de função serverless desprezível < 1s); dívida registrada
    // para trocar por now() do Postgres via RPC se incomodar.
    const endsAt = new Date(
      Date.now() + DURATION_SECONDS * 1000,
    ).toISOString();

    const { data: round, error: roundError } = await supabase
      .from("rounds")
      .insert({
        room_id: roomId,
        question_id: picked.id,
        question: snapshotQuestion,
        correct_answer: picked.answer,
        status: "open",
        duration_seconds: DURATION_SECONDS,
        ends_at: endsAt,
      })
      .select("id")
      .single();

    if (roundError || !round) {
      console.error("startRound: falha ao criar rodada", roundError);
      return fail(MESSAGES.internal);
    }

    const { error: statusError } = await supabase
      .from("rooms")
      .update({ status: "question" })
      .eq("id", roomId);

    if (statusError) {
      console.error("startRound: falha ao atualizar status da sala", statusError);
      return fail(MESSAGES.internal);
    }

    return ok({ roundId: round.id });
  } catch (err) {
    console.error("startRound: erro inesperado", err);
    return fail<StartRoundData>(MESSAGES.internal);
  }
}
