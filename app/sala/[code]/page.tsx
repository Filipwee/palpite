import Link from "next/link";

import { getRoomState } from "@/actions/get-room-state";
import { PlayerRoom } from "@/components/room/player-room";
import { SoundToggle } from "@/components/room/sound-toggle";
import { Button } from "@/components/ui/button";
import { getClientId } from "@/lib/identity";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ code: string }>;
}

/**
 * Tela do Jogador (DS-001 Tela 2). Server Component: resolve estado + identidade
 * e delega a interação ao client `PlayerRoom`. Sem realtime ainda (Etapa 6):
 * a sincronia se dá por router.refresh()/revalidatePath nas actions.
 */
export default async function PlayerPage({ params }: PageProps) {
  const { code } = await params;
  const normalized = code.toUpperCase();

  const state = await getRoomState(normalized);
  const clientId = await getClientId();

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

  return (
    <main className="relative mx-auto flex min-h-screen w-full max-w-md flex-col gap-5 p-5">
      <SoundToggle className="absolute right-3 top-3" />
      <PlayerRoom initialState={state.data} clientId={clientId} />
    </main>
  );
}
