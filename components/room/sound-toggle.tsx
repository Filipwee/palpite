"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { isMuted, setMuted, unlockSound } from "@/lib/sound";

/**
 * Toggle de mudo (🔊/🔇), fixo no canto das telas (DS-001).
 * Persiste em localStorage (`palpite_muted`); padrão LIGADO. Clicar também
 * destrava o AudioContext (gesto do usuário — R3 #13).
 */
export function SoundToggle({ className }: { className?: string }) {
  // Default não-mudo no SSR; sincroniza com localStorage no mount (evita hydration mismatch).
  const [muted, setMutedState] = React.useState(false);

  React.useEffect(() => {
    setMutedState(isMuted());
  }, []);

  function toggle() {
    unlockSound();
    const next = !muted;
    setMuted(next);
    setMutedState(next);
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-pressed={muted}
      aria-label={muted ? "Ativar som" : "Silenciar"}
      title={muted ? "Ativar som" : "Silenciar"}
      className={className}
    >
      <span aria-hidden className="text-lg">
        {muted ? "🔇" : "🔊"}
      </span>
    </Button>
  );
}
