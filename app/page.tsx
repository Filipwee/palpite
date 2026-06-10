"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { createRoom } from "@/actions/create-room";
import { Logo } from "@/components/brand/logo";
import { SoundToggle } from "@/components/room/sound-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_TOTAL_ROUNDS,
  ROUND_OPTIONS,
  type RoundOption,
} from "@/lib/game-config";
import { isValidRoomCode, ROOM_CODE_LENGTH } from "@/lib/room-code";
import { playClick, unlockSound } from "@/lib/sound";
import { cn } from "@/lib/utils";

export default function HomePage() {
  const router = useRouter();
  const [creating, setCreating] = React.useState(false);
  const [hostName, setHostName] = React.useState("");
  const [totalRounds, setTotalRounds] =
    React.useState<RoundOption>(DEFAULT_TOTAL_ROUNDS);
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    unlockSound();
    playClick();
    setError(null);
    // M3: o host também joga — precisa informar o nome ao criar a sala.
    const name = hostName.trim();
    if (name === "") {
      setError("Informe seu nome para criar a sala.");
      return;
    }
    setCreating(true);
    try {
      const res = await createRoom({ name, totalRounds });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/sala/${res.data.code}/host`);
    } finally {
      setCreating(false);
    }
  }

  function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    unlockSound();
    playClick();
    setError(null);
    const normalized = code.trim().toUpperCase();
    if (!isValidRoomCode(normalized)) {
      setError("Código inválido.");
      return;
    }
    router.push(`/sala/${normalized}`);
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center gap-8 p-6">
      <SoundToggle className="absolute right-4 top-4" />

      <div className="flex flex-col items-center text-center">
        <Logo size={72} className="pc-float" />
        <h1 className="mt-4 font-extrabold tracking-tight [font-size:clamp(2.25rem,9vw,3.5rem)]">
          <span className="pc-brand-green">Jogo do </span>
          <span className="pc-brand-orange">Palpite</span>
        </h1>
        <p className="mt-3 font-medium text-muted-foreground">
          Adivinhe o número. Sem passar!
        </p>
      </div>

      <div className="pc-shadow-card flex w-full max-w-md flex-col gap-6 rounded-2xl border border-border bg-card p-6">
        <form onSubmit={handleCreate} className="flex flex-col gap-2">
          <Input
            value={hostName}
            onChange={(e) => setHostName(e.target.value)}
            placeholder="Seu nome (você também joga)"
            maxLength={30}
            aria-label="Seu nome para criar a sala"
            aria-invalid={error != null}
          />

          <div
            role="radiogroup"
            aria-label="Número de rodadas"
            className="flex flex-col gap-1"
          >
            <span className="text-xs font-medium text-muted-foreground">
              Quantas rodadas?
            </span>
            <div className="flex gap-2 rounded-lg bg-muted p-1">
              {ROUND_OPTIONS.map((opt) => {
                const selected = totalRounds === opt;
                return (
                  <Button
                    key={opt}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    variant={selected ? "default" : "ghost"}
                    className={cn(
                      "h-11 flex-1 text-base font-semibold transition-transform",
                      selected && "scale-[1.02]",
                    )}
                    onClick={() => {
                      playClick();
                      setTotalRounds(opt);
                    }}
                  >
                    {opt}
                  </Button>
                );
              })}
            </div>
          </div>

          <Button type="submit" size="lg" disabled={creating}>
            {creating ? "Criando…" : "Criar sala"}
          </Button>
        </form>

        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          ou entre com um código
          <span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={handleJoin} className="flex gap-2">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="CÓDIGO"
            maxLength={ROOM_CODE_LENGTH}
            aria-label="Código da sala"
            aria-invalid={error != null}
            className="flex-1 font-mono uppercase tracking-[0.25em]"
          />
          <Button type="submit" variant="outline" className="h-12 sm:h-10">
            Entrar →
          </Button>
        </form>

        {error ? (
          <p className="text-center text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </main>
  );
}
