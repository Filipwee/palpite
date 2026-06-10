import Link from "next/link";

import { getRoomState } from "@/actions/get-room-state";
import { HostRoom } from "@/components/room/host-room";
import { SoundToggle } from "@/components/room/sound-toggle";
import { Button } from "@/components/ui/button";
import { getClientId } from "@/lib/identity";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ code: string }>;
}

/**
 * Painel do Host (DS-001 Tela 3). Server Component: resolve estado, confere se
 * o cookie é o host (gate de UI; a autorização real é server-side nas actions),
 * e delega a interação ao client `HostRoom`. Sem realtime ainda (Etapa 6).
 */
export default async function HostPage({ params }: PageProps) {
  const { code } = await params;
  const normalized = code.toUpperCase();

  // Gate host-only de UI: confere o cookie contra rooms.host_id (a autorização
  // real continua server-side nas actions). M3: o host NÃO vê mais a resposta
  // antecipadamente — getRoomState não recebe mais flag isHost.
  const clientId = await getClientId();
  const supabase = createServiceClient();
  const { data: roomRow } = await supabase
    .from("rooms")
    .select("host_id")
    .eq("code", normalized)
    .maybeSingle();

  const isHost = clientId != null && roomRow?.host_id === clientId;

  const state = await getRoomState(normalized);

  // M3: o host também joga. Resolve o playerId do host nesta sala (criado em
  // create-room) para o HostRoom poder enviar palpite e destacar "(você!)" no
  // ranking. Pode ser null em salas legadas (host criado antes de M3) — o
  // HostRoom degrada para "sem palpite" nesse caso.
  let hostPlayerId: string | null = null;
  if (isHost && state.ok && clientId != null) {
    const { data: hostPlayer } = await supabase
      .from("players")
      .select("id")
      .eq("room_id", state.data.room.id)
      .eq("client_id", clientId)
      .maybeSingle();
    hostPlayerId = hostPlayer?.id ?? null;
  }

  if (!state.ok) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-bold">Sala não existe</h1>
        <p className="text-muted-foreground">{state.error}</p>
        <Button asChild variant="outline">
          <Link href="/">Voltar à home</Link>
        </Button>
      </main>
    );
  }

  if (!isHost) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-bold">Você não é o host desta sala</h1>
        <Button asChild variant="outline">
          <Link href="/">Voltar à home</Link>
        </Button>
      </main>
    );
  }

  return (
    <main className="relative mx-auto flex min-h-screen w-full max-w-xl flex-col gap-5 p-5">
      <SoundToggle className="absolute right-3 top-3" />
      <HostRoom initialState={state.data} hostPlayerId={hostPlayerId} />
    </main>
  );
}
