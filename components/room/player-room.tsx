"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { joinRoom } from "@/actions/join-room";
import type { RoomState } from "@/actions/get-room-state";
import { GameOver } from "@/components/room/game-over";
import { GuessForm } from "@/components/room/guess-form";
import { Lobby } from "@/components/room/lobby";
import { QuestionDisplay } from "@/components/room/question-display";
import { Ranking } from "@/components/room/ranking";
import { Timer } from "@/components/room/timer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRoomChannel } from "@/lib/hooks/use-room-channel";
import { playClick, playReveal, unlockSound } from "@/lib/sound";

interface PlayerRoomProps {
  initialState: RoomState;
  /** client_id do cookie — usado só para saber se este browser já é um player. */
  clientId: string | null;
}

/**
 * Orquestra a Tela do Jogador (DS-001 2a–2d) sem realtime (Etapa 5).
 * Sincroniza chamando router.refresh() após ações e ao expirar o timer.
 */
export function PlayerRoom({ initialState }: PlayerRoomProps) {
  const router = useRouter();
  const state = initialState; // re-render vem do refresh do server component
  const { room, players, currentRound, roundsPlayed, isFinished } = state;

  // Realtime (ADR-001): qualquer mudança em rooms/rounds/guesses da sala dispara
  // router.refresh(), re-buscando getRoomState server-side. Sem montar estado no
  // client (anti-cheat preservado).
  useRoomChannel(room.id);

  // Identidade local do jogador nesta sala (setada ao entrar). Sem realtime,
  // não dá para casar client_id↔player a partir de players; guardamos o id do join.
  const [playerId, setPlayerId] = React.useState<string | null>(null);

  // Fim de jogo em 2 passos (decisão do Filipe): primeiro o reveal da ÚLTIMA
  // pergunta (resposta + ranking), e só depois a tela de campeão — destravada
  // pelo botão "Ver campeão". Estado local: persiste entre refreshes do realtime.
  const [showChampion, setShowChampion] = React.useState(false);

  // Som de reveal: dispara 1x quando entra no estado closed/reveal.
  const revealedRef = React.useRef(false);
  React.useEffect(() => {
    const revealing = currentRound?.status === "closed";
    if (revealing && !revealedRef.current) {
      revealedRef.current = true;
      playReveal();
    }
    if (!revealing) revealedRef.current = false;
  }, [currentRound?.status]);

  // FIM DE JOGO (PB-005): tem precedência sobre tudo — inclusive sobre o join.
  // Passo 1: reveal da ÚLTIMA pergunta (resposta + ranking) com botão "Ver campeão".
  // Passo 2: tela de campeão. (Decisão do Filipe: não pular a resposta final.)
  if (isFinished) {
    if (
      !showChampion &&
      currentRound &&
      currentRound.status === "closed" &&
      currentRound.correctAnswer != null
    ) {
      return (
        <div className="flex flex-col gap-4 pt-6">
          <p className="text-center text-sm font-semibold uppercase tracking-wide text-accent-400">
            Última pergunta — resultado
          </p>
          <Ranking
            players={players}
            guesses={currentRound.guesses}
            correctAnswer={currentRound.correctAnswer}
            selfPlayerId={playerId}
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
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-4 pt-6">
        <GameOver players={players} selfPlayerId={playerId} isHost={false} />
      </div>
    );
  }

  // Estado: ainda não entrou (sem player local).
  if (!playerId) {
    return (
      <JoinForm
        roomCode={room.code}
        onJoined={(pid) => {
          setPlayerId(pid);
          router.refresh();
        }}
      />
    );
  }

  // Progresso "Rodada N de M" (PB-005) — chip no header sticky.
  const header = (current?: number) => (
    <header className="sticky top-0 z-10 -mx-5 mb-1 flex items-center gap-2 border-b border-primary-100/60 bg-background/80 px-5 py-2.5 backdrop-blur">
      <span className="text-sm">
        Sala{" "}
        <span className="font-mono text-base font-bold tracking-[0.25em] text-primary-700">
          {room.code}
        </span>
      </span>
      {current != null ? (
        <span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700">
          Rodada {Math.min(current, room.totalRounds)} de {room.totalRounds}
        </span>
      ) : null}
    </header>
  );

  // Reveal — ranking.
  if (currentRound && currentRound.status === "closed" && currentRound.correctAnswer != null) {
    return (
      <>
        {header(roundsPlayed)}
        <Ranking
          players={players}
          guesses={currentRound.guesses}
          correctAnswer={currentRound.correctAnswer}
          selfPlayerId={playerId}
        />
        <p className="text-center text-sm text-muted-foreground">
          Aguardando o host iniciar a próxima…
        </p>
      </>
    );
  }

  // Rodada aberta — palpitando.
  if (currentRound && currentRound.status === "open" && currentRound.endsAt) {
    return (
      <>
        {header(roundsPlayed + 1)}
        <Timer
          endsAt={currentRound.endsAt}
          duration={currentRound.duration}
          onExpire={() => router.refresh()}
        />
        <QuestionDisplay question={currentRound.question} />
        <GuessForm
          roomId={room.id}
          roundId={currentRound.id}
          onSubmitted={() => router.refresh()}
        />
      </>
    );
  }

  // Vazio — sala em lobby, sem rodada. Mesma "sala de espera" do host.
  return (
    <>
      {header()}
      <Lobby code={room.code} players={players} />
      <p className="text-center text-sm font-medium text-primary-700">
        Aguardando o host lançar a primeira pergunta…
      </p>
    </>
  );
}

function JoinForm({
  roomCode,
  onJoined,
}: {
  roomCode: string;
  onJoined: (playerId: string) => void;
}) {
  const [name, setName] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    unlockSound();
    playClick();
    setError(null);
    if (name.trim() === "") {
      setError("Informe um nome.");
      return;
    }
    setPending(true);
    try {
      const res = await joinRoom({ code: roomCode, name: name.trim() });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onJoined(res.data.playerId);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-12">
      <div className="text-center">
        <p className="text-sm text-muted-foreground">
          Sala{" "}
          <span className="font-mono text-base font-bold tracking-[0.25em] text-primary-700">
            {roomCode}
          </span>
        </p>
        <h1 className="pc-brand-green mt-2 text-2xl font-extrabold">
          Como você se chama?
        </h1>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="name" className="sr-only">
          Seu nome
        </Label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Seu nome"
          maxLength={30}
          autoFocus
          aria-invalid={error != null}
        />
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Entrando…" : "Entrar 🎮"}
      </Button>
      {error ? (
        <p className="text-center text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
