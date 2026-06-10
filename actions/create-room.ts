"use server";

import { getOrCreateClientId } from "@/lib/identity";
import { generateRoomCode } from "@/lib/room-code";
import { createServiceClient } from "@/lib/supabase/server";
import { createRoomSchema } from "@/lib/validators";

import { ActionResult, fail, MESSAGES, ok } from "./result";
import { isUniqueViolation } from "./supabase-errors";

/**
 * Número máximo de tentativas de gerar um código único antes de desistir.
 * Com alfabeto de 32 chars e 6 posições há ~1.07 bilhão de combinações;
 * colisão é improvável, então 5 tentativas é folga generosa.
 */
// Não exportado: arquivos 'use server' só podem exportar funções async.
const MAX_CODE_ATTEMPTS = 5;

export interface CreateRoomData {
  code: string;
}

/**
 * Cria uma sala nova com o cliente atual como host. (M3 — o host TAMBÉM joga.)
 *
 * - A identidade (host_id / client_id do player) vem do cookie httpOnly
 *   (getOrCreateClientId) — NUNCA do corpo da requisição (TM-001).
 * - O nome do host é validado por createRoomSchema (mesmas regras de joinRoom).
 * - Gera código único com retry em colisão da constraint unique(rooms.code).
 * - Numa só operação cria a room ('lobby') E o player do host (mesmo client_id
 *   do cookie, name informado). O host entra como jogador da própria sala — vai
 *   palpitar igual aos demais (M3) e conta no "X de Y".
 */
export async function createRoom(
  input: unknown,
): Promise<ActionResult<CreateRoomData>> {
  const parsed = createRoomSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Dados inválidos.");
  }

  try {
    const hostId = await getOrCreateClientId();
    const supabase = createServiceClient();

    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
      const code = generateRoomCode();

      const { data: room, error } = await supabase
        .from("rooms")
        .insert({
          code,
          host_id: hostId,
          status: "lobby",
          // PB-005: alvo de rodadas escolhido pelo host (validado em ROUND_OPTIONS).
          total_rounds: parsed.data.totalRounds,
        })
        .select("id, code")
        .single();

      if (!error && room) {
        // Cria o player do host na mesma sala (M3). Upsert por (room_id, client_id)
        // é idempotente — se a action for reexecutada, não duplica o host.
        const { error: playerError } = await supabase.from("players").upsert(
          { room_id: room.id, client_id: hostId, name: parsed.data.name },
          { onConflict: "room_id,client_id" },
        );

        if (playerError) {
          console.error("createRoom: falha ao criar player do host", playerError);
          return fail(MESSAGES.internal);
        }

        return ok({ code: room.code });
      }

      // Colisão de código: tenta de novo com um código novo.
      if (error && isUniqueViolation(error)) {
        continue;
      }

      // Qualquer outro erro de banco: não insistir.
      if (error) {
        console.error("createRoom: falha ao inserir sala", error);
        return fail(MESSAGES.internal);
      }
    }

    // Esgotou as tentativas só com colisões.
    return fail(MESSAGES.codeGenFailed);
  } catch (err) {
    console.error("createRoom: erro inesperado", err);
    return fail<CreateRoomData>(MESSAGES.internal);
  }
}
