"use server";

import { getOrCreateClientId } from "@/lib/identity";
import { createServiceClient } from "@/lib/supabase/server";
import { joinRoomSchema } from "@/lib/validators";

import { ActionResult, fail, MESSAGES, ok } from "./result";

export interface JoinRoomData {
  roomId: string;
  playerId: string;
}

/**
 * Entra numa sala existente como jogador.
 *
 * - Valida { code, name } com joinRoomSchema (NUNCA confia no client — TM-001).
 * - Resolve a sala pelo código; not-found se não existir.
 * - Upsert do player por (room_id, client_id): em reentrada, sobrescreve o nome
 *   sem criar duplicata (constraint unique(room_id, client_id)).
 * - client_id vem do cookie httpOnly, nunca do corpo.
 */
export async function joinRoom(
  input: unknown,
): Promise<ActionResult<JoinRoomData>> {
  const parsed = joinRoomSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Dados inválidos.");
  }

  try {
    const clientId = await getOrCreateClientId();
    const supabase = createServiceClient();

    const { data: room, error: roomError } = await supabase
      .from("rooms")
      .select("id")
      .eq("code", parsed.data.code)
      .maybeSingle();

    if (roomError) {
      console.error("joinRoom: falha ao buscar sala", roomError);
      return fail(MESSAGES.internal);
    }
    if (!room) {
      return fail(MESSAGES.roomNotFound);
    }

    const { data: player, error: playerError } = await supabase
      .from("players")
      .upsert(
        { room_id: room.id, client_id: clientId, name: parsed.data.name },
        { onConflict: "room_id,client_id" },
      )
      .select("id")
      .single();

    if (playerError || !player) {
      console.error("joinRoom: falha no upsert do jogador", playerError);
      return fail(MESSAGES.internal);
    }

    return ok({ roomId: room.id, playerId: player.id });
  } catch (err) {
    console.error("joinRoom: erro inesperado", err);
    return fail<JoinRoomData>(MESSAGES.internal);
  }
}
