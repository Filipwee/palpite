"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { closeRound } from "@/actions/close-round";
import type { RoomState } from "@/actions/get-room-state";
import { startRound } from "@/actions/start-round";
import { GameOver } from "@/components/room/game-over";
import { GuessForm } from "@/components/room/guess-form";
import { Lobby } from "@/components/room/lobby";
import { QuestionDisplay } from "@/components/room/question-display";
import { Ranking } from "@/components/room/ranking";
import { Timer } from "@/components/room/timer";
import { Button } from "@/components/ui/button";
import { useRoomChannel } from "@/lib/hooks/use-room-channel";
import { DURATION_SECONDS } from "@/lib/round-timer";
import { playClick, playReveal, unlockSound } from "@/lib/sound";

/**
 * Painel do Host (DS-001 Tela 3).
 *
 * M3 — o host é um PLAYER NORMAL: a tela do host = tela do jogador (pergunta +
 * timer + guess-form para palpitar). O único poder extra do host é Iniciar /
 * Nova rodada — ele NÃO encerra a rodada manualmente. O encerramento é sempre
 * automático: quando todos palpitarem (early-close, ≥2 jogadores) ou aos 0s do
 * timer. O host palpita igual aos demais e NÃO vê a resposta antes do reveal
 * (correctAnswer só chega quando 'closed'). O contador "X de Y" conta o host.
 */
export function HostRoom({
  initialState,
  hostPlayerId,
}: {
  initialState: RoomState;
  /** playerId do host nesta sala (M3) — para palpitar e destacar "(você!)". */
  hostPlayerId: string | null;
}) {
  const router = useRouter();
  const { room, players, currentRound, roundsPlayed, isFinished } = initialState;

  // Fim de jogo em 2 passos (decisão do Filipe): reveal da ÚLTIMA pergunta antes
  // da tela de campeão. Estado local persiste entre refreshes do realtime.
  const [showChampion, setShowChampion] = React.useState(false);

  // Realtime (ADR-001 + ADR-004): eventos de rounds (inclusive guess_count) e de
  // entrada de jogadores (players) disparam refresh — o contador "X de Y" e o
  // ranking atualizam sozinhos. O early-close (M1) chega como UPDATE de rounds
  // (status->closed) e leva todos ao reveal sem ação do host.
  useRoomChannel(room.id);

  const revealedRef = React.useRef(false);
  React.useEffect(() => {
    const revealing = currentRound?.status === "closed";
    if (revealing && !revealedRef.current) {
      revealedRef.current = true;
      playReveal();
    }
    if (!revealing) revealedRef.current = false;
  }, [currentRound?.status]);

  // Progresso "Rodada N de M" (PB-005). Durante a rodada aberta, a atual ainda não
  // está apurada → mostramos roundsPlayed+1; no reveal mostramos roundsPlayed.
  const roundChip = (current: number) => (
    <span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700">
      Rodada {Math.min(current, room.totalRounds)} de {room.totalRounds}
    </span>
  );

  const header = (current?: number) => (
    <header className="sticky top-0 z-10 -mx-5 mb-1 flex items-center gap-2 border-b border-primary-100/60 bg-background/80 px-5 py-2.5 backdrop-blur">
      <span className="text-sm">
        Sala{" "}
        <span className="font-mono text-base font-bold tracking-[0.25em] text-primary-700">
          {room.code}
        </span>
      </span>
      {current != null ? roundChip(current) : null}
      <span className="flex-1" />
      <CopyCodeButton code={room.code} />
    </header>
  );

  // Mini-barra de progresso "X de Y enviaram" (DS-002 Tela 2).
  const submittedBar = (count: number, total: number) => {
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return (
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">
          Enviaram: {count} de {total}
        </p>
        <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  };

  // FIM DE JOGO (PB-005): tem precedência. Passo 1 — reveal da ÚLTIMA pergunta
  // (resposta + ranking) com botão "Ver campeão". Passo 2 — tela de campeão.
  // (Decisão do Filipe: não pular a resposta final.)
  if (isFinished) {
    if (
      !showChampion &&
      currentRound &&
      currentRound.status === "closed" &&
      currentRound.correctAnswer != null
    ) {
      return (
        <>
          {header(roundsPlayed)}
          <p className="text-center text-sm font-semibold uppercase tracking-wide text-accent-400">
            Última pergunta — resultado
          </p>
          <Ranking
            players={players}
            guesses={currentRound.guesses}
            correctAnswer={currentRound.correctAnswer}
            selfPlayerId={hostPlayerId}
          />
          <Button
            size="lg"
            onClick={() => {
              unlockSound();
              playClick();
              setShowChampion(true);
            }}
          >
            Ver campeão 🏆
          </Button>
        </>
      );
    }
    return (
      <>
        {header()}
        <GameOver players={players} selfPlayerId={hostPlayerId} isHost />
      </>
    );
  }

  // Reveal (host) — mesmo ranking do jogador, destacando o host como "(você!)".
  if (currentRound && currentRound.status === "closed" && currentRound.correctAnswer != null) {
    return (
      <>
        {header(roundsPlayed)}
        <Ranking
          players={players}
          guesses={currentRound.guesses}
          correctAnswer={currentRound.correctAnswer}
          selfPlayerId={hostPlayerId}
        />
        <StartRoundButton
          roomId={room.id}
          onStarted={() => router.refresh()}
          label="▶ Nova rodada"
        />
      </>
    );
  }

  // Rodada em andamento: o host JOGA (pergunta + timer + guess-form) e tem os
  // controles de host por baixo. Sem reveal antecipado da resposta (M3).
  if (currentRound && currentRound.status === "open" && currentRound.endsAt) {
    return (
      <>
        {header(roundsPlayed + 1)}
        <Timer
          endsAt={currentRound.endsAt}
          duration={currentRound.duration}
          onExpire={() => {
            // Host dispara o auto-close aos 0s (ADR-002 §5). Idempotente.
            void closeRound(room.id, currentRound.id).then(() => router.refresh());
          }}
        />
        <QuestionDisplay question={currentRound.question} />
        {hostPlayerId ? (
          <GuessForm
            roomId={room.id}
            roundId={currentRound.id}
            onSubmitted={() => router.refresh()}
          />
        ) : null}
        {submittedBar(currentRound.guessCount, players.length)}
      </>
    );
  }

  // Lobby — cara de "sala de espera" de jogo: código em tiles + chips dos jogadores.
  return (
    <>
      {header()}
      <Lobby code={room.code} players={players} />
      <StartRoundButton
        roomId={room.id}
        onStarted={() => router.refresh()}
        label={`▶ Iniciar rodada (${DURATION_SECONDS}s)`}
      />
    </>
  );
}

function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          // clipboard indisponível: ignora (o código está visível na tela)
        }
      }}
    >
      {copied ? "Copiado!" : "Copiar"}
    </Button>
  );
}

/**
 * Botão de iniciar/nova rodada (PIVOT PB-003). Sem inputs: o servidor sorteia a
 * pergunta. Se o banco da sala esgotar, a action retorna "Acabaram as perguntas
 * desta sala" e mostramos esse estado em vez de erro genérico.
 */
function StartRoundButton({
  roomId,
  onStarted,
  label,
}: {
  roomId: string;
  onStarted: () => void;
  label: string;
}) {
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  async function handleStart() {
    unlockSound();
    playClick();
    setError(null);
    setPending(true);
    try {
      // PIVOT: input vazio — pergunta e resposta vêm do sorteio no servidor.
      const res = await startRound(roomId, {});
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onStarted();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" size="lg" disabled={pending} onClick={handleStart}>
        {pending ? "Sorteando…" : label}
      </Button>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
