"use client";

import * as React from "react";

import { submitGuess } from "@/actions/submit-guess";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AnimatedCheck, Toast } from "@/components/ui/toast";
import { playSubmit, unlockSound } from "@/lib/sound";

interface GuessFormProps {
  roomId: string;
  roundId: string;
  /** Palpite já enviado nesta rodada (para o modo "Atualizar palpite"). */
  currentGuess?: number | null;
  /** Chamado após envio bem-sucedido (ex.: router.refresh()). */
  onSubmitted?: (value: number) => void;
}

/**
 * Formulário de palpite (DS-001 Tela Jogador 2b). Input numérico + botão laranja
 * "Enviar 🎯" (vira "Atualizar palpite" no reenvio). Trata roundExpired
 * ("Tempo esgotado") como mensagem de erro inline.
 */
export function GuessForm({
  roomId,
  roundId,
  currentGuess,
  onSubmitted,
}: GuessFormProps) {
  const [value, setValue] = React.useState(
    currentGuess != null ? String(currentGuess) : "",
  );
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const [sent, setSent] = React.useState<number | null>(currentGuess ?? null);
  // Toast efêmero "Palpite enviado ✓" (DS-002 microinteração I). O feedback
  // persistente continua no <p> abaixo do form — o toast é só o tempero.
  const [toastTick, setToastTick] = React.useState(0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    unlockSound(); // gesto do usuário → destrava áudio

    const num = Number(value);
    if (value.trim() === "" || !Number.isFinite(num)) {
      setError("Digite um número válido.");
      return;
    }

    setPending(true);
    try {
      const res = await submitGuess(roomId, roundId, { value: num });
      if (!res.ok) {
        setError(res.error); // inclui "Tempo esgotado." (roundExpired)
        return;
      }
      setSent(num);
      setToastTick((t) => t + 1);
      playSubmit();
      onSubmitted?.(num);
    } finally {
      setPending(false);
    }
  }

  const isResend = sent != null;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <Label
        htmlFor="guess"
        className="text-sm font-semibold uppercase tracking-[0.18em] text-accent-400"
      >
        Seu palpite
      </Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="guess"
          type="number"
          inputMode="numeric"
          step="any"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Seu número"
          disabled={pending}
          aria-invalid={error != null}
          className="h-16 flex-1 rounded-2xl border-accent/40 text-center font-mono text-3xl font-extrabold tabular-nums text-accent-400 placeholder:text-muted-foreground focus-visible:ring-accent-400 sm:text-2xl"
        />
        <Button
          type="submit"
          disabled={pending}
          className="pc-cta-orange h-16 rounded-2xl px-6 text-lg font-bold sm:h-16"
        >
          {pending ? "Enviando…" : isResend ? "Atualizar" : "Enviar"}
        </Button>
      </div>
      {sent != null && !error ? (
        <p className="flex items-center gap-1.5 text-sm font-medium text-success">
          <AnimatedCheck key={toastTick} />
          Seu palpite: {sent}
        </p>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <Toast show={toastTick > 0} key={toastTick}>
        <AnimatedCheck />
        Palpite enviado
      </Toast>
    </form>
  );
}
