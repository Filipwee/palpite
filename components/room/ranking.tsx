import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { computeRoundWinner } from "@/lib/scoring";
import { cn } from "@/lib/utils";

interface RankingPlayer {
  id: string;
  name: string;
  score: number;
}

interface RankingGuess {
  playerId: string;
  value: number;
  submittedAt: string;
}

interface RankingProps {
  players: RankingPlayer[];
  guesses: RankingGuess[];
  correctAnswer: number;
  /** id do jogador atual, para destacar "(você!)". */
  selfPlayerId?: string | null;
}

/**
 * Ranking do reveal (DS-001 2d/3c): vencedor destacado em laranja, "passou ✗"
 * em quem ultrapassou, +1 no vencedor, e o placar acumulado.
 */
export function Ranking({
  players,
  guesses,
  correctAnswer,
  selfPlayerId,
}: RankingProps) {
  const result = computeRoundWinner(
    guesses.map((g) => ({
      playerId: g.playerId,
      value: g.value,
      submittedAt: g.submittedAt,
    })),
    correctAnswer,
  );

  const nameOf = (id: string) =>
    players.find((p) => p.id === id)?.name ?? "—";

  // Palpites desta rodada ordenados: vencedor primeiro, depois por proximidade.
  const rows = [...guesses].sort((a, b) => {
    if (a.playerId === result.winnerId) return -1;
    if (b.playerId === result.winnerId) return 1;
    return Math.abs(a.value - correctAnswer) - Math.abs(b.value - correctAnswer);
  });

  // Placar acumulado, ordenado por score desc.
  const standings = [...players].sort((a, b) => b.score - a.score);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Resultado da rodada</CardTitle>
        <p className="text-sm text-muted-foreground">
          Resposta certa: <span className="font-semibold">{correctAnswer}</span>
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ul className="flex flex-col gap-2">
          {rows.map((g, i) => {
            const isWinner = g.playerId === result.winnerId;
            const passed = g.value > correctAnswer;
            const isSelf = selfPlayerId != null && g.playerId === selfPlayerId;
            return (
              <li
                key={g.playerId}
                // J — stagger (fade+slide), 70ms entre linhas. L — pop no vencedor.
                // Reduced-motion zera ambos via CSS (estado final idêntico).
                className={cn(
                  "flex items-center justify-between rounded-xl border px-3 py-2.5",
                  isWinner
                    ? "pc-pop border-accent bg-accent/15 font-semibold shadow-[0_0_22px_rgba(249,115,22,0.3)]"
                    : "pc-rise border-border bg-secondary/30",
                )}
                style={isWinner ? undefined : { animationDelay: `${i * 70}ms` }}
              >
                <span className="flex items-center gap-2">
                  {isWinner ? <span aria-hidden>🏆</span> : null}
                  {nameOf(g.playerId)}
                  {isSelf ? (
                    <span className="rounded-full bg-primary-100 px-2 py-0.5 text-xs font-medium text-primary-700">
                      você!
                    </span>
                  ) : null}
                </span>
                <span className="flex items-center gap-2 tabular-nums">
                  {g.value}
                  {passed ? (
                    <Badge variant="destructive">passou ✗</Badge>
                  ) : null}
                  {isWinner ? <Badge variant="accent">+1</Badge> : null}
                </span>
              </li>
            );
          })}
          {rows.length === 0 ? (
            <li className="text-sm text-muted-foreground">
              Ninguém enviou palpite nesta rodada.
            </li>
          ) : null}
        </ul>

        <div>
          <p className="mb-2 text-sm font-medium">Placar acumulado:</p>
          <ul className="flex flex-wrap gap-2">
            {standings.map((p, i) => (
              <li
                key={p.id}
                className="flex items-center gap-1.5 rounded-full border border-primary-100 bg-primary-50 px-2.5 py-1 text-sm"
              >
                <span className="font-semibold tabular-nums text-primary-700">
                  {i + 1}º
                </span>
                <span className="text-foreground">{p.name}</span>
                <span className="font-semibold tabular-nums">{p.score}</span>
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
