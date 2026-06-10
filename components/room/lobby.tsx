import { CodeTiles } from "@/components/room/code-tiles";
import { PlayerChips } from "@/components/room/player-chips";
import { Card, CardContent } from "@/components/ui/card";

interface LobbyPlayer {
  id: string;
  name: string;
}

/**
 * Sala de espera (DS — lobby) compartilhada pelo host e pelo jogador que aguarda
 * a 1ª rodada. Código em tiles estilo OTP + jogadores como chips com avatar.
 * Só visual: não dispara ações nem toca em estado da sala.
 */
export function Lobby({
  code,
  players,
}: {
  code: string;
  players: LobbyPlayer[];
}) {
  return (
    <Card className="overflow-hidden border-primary-100/70 bg-gradient-to-br from-primary/[0.06] to-accent/[0.05]">
      <CardContent className="flex flex-col items-center gap-6 py-8">
        <CodeTiles code={code} />

        <div className="flex w-full flex-col items-center gap-3">
          <span className="text-sm font-semibold text-foreground">
            {players.length === 0
              ? "Aguardando jogadores…"
              : `${players.length} ${players.length === 1 ? "jogador" : "jogadores"} na sala`}
          </span>

          {players.length === 0 ? (
            <p className="max-w-xs text-center text-sm text-muted-foreground">
              Compartilhe o código acima — quem entrar aparece aqui na hora. 🎮
            </p>
          ) : (
            <PlayerChips players={players} />
          )}
        </div>
      </CardContent>
    </Card>
  );
}
