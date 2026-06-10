"use client";

import * as React from "react";

/**
 * Confete da tela de campeão (DS-002 §3, microinteração N).
 *
 * - lib `canvas-confetti` (MIT) importada DINAMICAMENTE → não pesa o bundle das
 *   outras rotas (Home, sala em andamento). Só carrega quando esta tela monta.
 * - Guarda de `prefers-reduced-motion`: não dispara nada nesse caso.
 * - Cores da marca (verde neon/laranja). Curto (~2.5s).
 * - Decorativo: não renderiza markup visível, é só efeito imperativo.
 */
export function Confetti({ fire }: { fire: boolean }) {
  const firedRef = React.useRef(false);

  React.useEffect(() => {
    if (!fire || firedRef.current) return;
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    firedRef.current = true;

    let cancelled = false;
    void import("canvas-confetti").then(({ default: confetti }) => {
      if (cancelled) return;
      const colors = ["#22C55E", "#2BE56A", "#F97316", "#FB923C"];
      const end = Date.now() + 2500;

      const frame = () => {
        confetti({
          particleCount: 4,
          angle: 60,
          spread: 60,
          origin: { x: 0, y: 0.7 },
          colors,
        });
        confetti({
          particleCount: 4,
          angle: 120,
          spread: 60,
          origin: { x: 1, y: 0.7 },
          colors,
        });
        if (Date.now() < end) requestAnimationFrame(frame);
      };
      frame();
    });

    return () => {
      cancelled = true;
    };
  }, [fire]);

  return null;
}
