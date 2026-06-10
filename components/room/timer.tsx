"use client";

import * as React from "react";

import { Progress } from "@/components/ui/progress";
import {
  remainingSeconds,
  urgencyLevel,
  DURATION_SECONDS,
} from "@/lib/round-timer";
import { playTick } from "@/lib/sound";
import { cn } from "@/lib/utils";

/** Marcos em que o aria-live anuncia (não a cada segundo — evita floodar SR). */
const ANNOUNCE_MARKS = new Set([30, 20, 10, 5, 4, 3, 2, 1, 0]);

interface TimerProps {
  /** Instante absoluto de término (ISO) — fonte da hora (ADR-002). */
  endsAt: string;
  /** Duração total (para o clamp e a barra). Default 30. */
  duration?: number;
  /** Chamado UMA vez quando o tempo chega a 0. */
  onExpire?: () => void;
}

/**
 * Cronômetro derivado de `ends_at` (ADR-002 §3 / DS-001).
 *
 * - Conta regressivamente; cor azul >10s, laranja 5–10s, vermelho+pulso <5s.
 * - Tique sonoro por segundo nos últimos 5s (respeita mudo via lib/sound).
 * - role="timer" + aria-live anunciando em marcos; o número textual é sempre
 *   visível (cor nunca é o único sinal — daltonismo).
 * - prefers-reduced-motion: sem pulso (só cor + número).
 */
export function Timer({ endsAt, duration = DURATION_SECONDS, onExpire }: TimerProps) {
  const endsAtMs = React.useMemo(() => new Date(endsAt).getTime(), [endsAt]);
  const [secs, setSecs] = React.useState(() =>
    remainingSeconds(endsAtMs, Date.now(), duration),
  );

  const expiredRef = React.useRef(false);
  const lastTickRef = React.useRef<number>(-1);
  const onExpireRef = React.useRef(onExpire);
  onExpireRef.current = onExpire;

  const reducedMotion = React.useRef(false);
  React.useEffect(() => {
    reducedMotion.current =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  React.useEffect(() => {
    expiredRef.current = false;
    lastTickRef.current = -1;

    function update() {
      const remaining = remainingSeconds(endsAtMs, Date.now(), duration);
      setSecs(remaining);

      // Tique 1x por segundo nos últimos 5s (não conta o 0).
      if (remaining > 0 && remaining < 5 && lastTickRef.current !== remaining) {
        lastTickRef.current = remaining;
        playTick();
      }

      if (remaining <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        onExpireRef.current?.();
      }
    }

    update();
    const id = window.setInterval(update, 300);
    return () => window.clearInterval(id);
  }, [endsAtMs, duration]);

  const urgency = urgencyLevel(secs);
  const pct = Math.max(0, Math.min(100, (secs / duration) * 100));

  const indicatorClass = {
    calm: "bg-primary", // verde neon
    warn: "bg-accent", // laranja
    urgent: "bg-destructive", // vermelho
  }[urgency];

  const numberClass = {
    calm: "text-primary-900 pc-glow-green",
    warn: "text-accent-400 pc-glow-orange",
    urgent: "text-destructive pc-glow-red",
  }[urgency];

  const pulse =
    urgency === "urgent" && secs > 0 && !reducedMotion.current
      ? "motion-safe:animate-pulse"
      : "";

  const announce = ANNOUNCE_MARKS.has(secs);

  // F — estremecer sutil nos últimos 3s (desligado em reduced-motion via CSS).
  const shake =
    urgency === "urgent" && secs > 0 && secs <= 3 && !reducedMotion.current
      ? "pc-shake"
      : "";

  return (
    <div
      className={cn("flex flex-col items-center gap-3", shake)}
      role="timer"
      aria-label="Tempo restante da rodada"
    >
      <span
        // key={secs}: remonta o span a cada segundo → reativa o pc-tick-pop (D).
        key={reducedMotion.current ? undefined : secs}
        className={cn(
          "text-center font-mono font-extrabold leading-none tabular-nums [font-size:clamp(3rem,16vw,5rem)]",
          numberClass,
          pulse,
          !reducedMotion.current && secs > 0 && "pc-tick-pop",
        )}
        aria-live={announce ? "polite" : "off"}
      >
        {secs === 0 ? "Tempo!" : `${secs}s`}
      </span>
      <Progress
        value={pct}
        indicatorClassName={cn(indicatorClass, "transition-all")}
        className="w-full"
      />
    </div>
  );
}
