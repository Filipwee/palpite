"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { Confetti } from "@/components/room/confetti";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { computeFinalStandings } from "@/lib/game-config";
import { playClick, unlockSound } from "@/lib/sound";
import { cn } from "@/lib/utils";

interface GameOverPlayer {
  id: string;
  name: string;
  score: number;
}

/**
 * Tela de CAMPEÃO / fim de jogo (PB-005).
 *
 * Mostrada quando rooms.status === 'finished' (alvo de rodadas atingido OU banco
 * de perguntas esgotado — encerramento gracioso). Destaca o(s) campeão(ões) —
 * maior score; empate de score = co-campeões (regra de produto) — e lista o
 * ranking final completo. CTA varia por papel (host pode criar nova sala;
 * jogador volta à home).
 *
 * A seleção de campeão usa `computeFinalStandings` (lib/game-config, pura).
 */
export function GameOver({
  players,
  selfPlayerId,
  isHost,
}: {
  players: GameOverPlayer[];
  selfPlayerId?: string | null;
  isHost: boolean;
}) {
  const router = useRouter();
  const { ranking, champions, topScore } = computeFinalStandings(players);

  const championNames = champions.map((c) => c.name);
  const isTie = champions.length > 1;
  // Quando ninguém pontuou (topScore 0 e todos zerados), evita anunciar "campeão
  // com 0 pontos" como se fosse vitória — trata como sem vencedor.
  const hasWinner = topScore > 0 && champions.length > 0;

  function goHome() {
    unlockSound();
    playClick();
    router.push("/");
  }

  // Medalhas como reforço da posição (cor nunca é o único sinal — a11y).
  const medalOf = (i: number) =>
    i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : null;

  return (
    <Card className={cn(hasWinner ? "pc-shadow-champion border-accent" : "border-border")}>
      {/* Confete decorativo (aria-hidden, guard de reduced-motion no wrapper). */}
      <Confetti fire={hasWinner} />
      <CardHeader className="text-center">
        {hasWinner ? (
          <>
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
              <span
                aria-hidden
                className="pc-halo absolute inset-0 rounded-full bg-accent/30 blur-md"
              />
              <span aria-hidden className="pc-trophy-bounce relative text-5xl">
                🏆
              </span>
            </div>
            <CardTitle className="mt-1 text-2xl">Fim de jogo!</CardTitle>
            <p className="pc-brand-orange mt-1 text-2xl font-extrabold">
              {isTie
                ? `Empate! ${championNames.join(" & ")}`
                : championNames[0]}
            </p>
            <p className="text-sm font-medium text-muted-foreground">
              {topScore} {topScore === 1 ? "ponto" : "pontos"}
            </p>
          </>
        ) : (
          <>
            <CardTitle className="text-2xl">🏁 Fim de jogo!</CardTitle>
            <p className="mt-2 text-muted-foreground">
              Ninguém pontuou nesta partida.
            </p>
          </>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div>
          <p className="mb-2 text-sm font-medium">Ranking final</p>
          <ol className="flex flex-col gap-2">
            {ranking.map((p, i) => {
              const isChampion = hasWinner && p.score === topScore;
              const isSelf = selfPlayerId != null && p.id === selfPlayerId;
              const medal = medalOf(i);
              return (
                <li
                  key={p.id}
                  className={cn(
                    "pc-rise flex items-center justify-between rounded-md border px-3 py-2",
                    isChampion && "border-accent bg-accent/10 font-semibold",
                  )}
                  style={{ animationDelay: `${i * 70}ms` }}
                >
                  <span className="flex items-center gap-2">
                    {medal ? (
                      <span aria-hidden className="text-lg">
                        {medal}
                      </span>
                    ) : null}
                    <span className="tabular-nums text-muted-foreground">
                      {i + 1}º
                    </span>
                    {p.name}
                    {isSelf ? (
                      <span className="rounded-full bg-primary-100 px-2 py-0.5 text-xs font-medium text-primary-700">
                        você!
                      </span>
                    ) : null}
                  </span>
                  <Badge variant={isChampion ? "accent" : "secondary"}>
                    {p.score}
                  </Badge>
                </li>
              );
            })}
            {ranking.length === 0 ? (
              <li className="text-sm text-muted-foreground">
                Nenhum jogador participou.
              </li>
            ) : null}
          </ol>
        </div>

        <Button type="button" size="lg" onClick={goHome}>
          {isHost ? "➕ Nova sala" : "← Voltar à home"}
        </Button>
      </CardContent>
    </Card>
  );
}
