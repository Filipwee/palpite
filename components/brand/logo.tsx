import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Marca do Jogo do Palpite — estilo "duvido.fun": squircle de cor sólida
 * (verde neon da marca) com uma letra "P" bold centralizada e glow neon.
 */
export function Logo({
  className,
  size = 56,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("pc-logo inline-grid place-items-center font-extrabold", className)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.6,
        borderRadius: size * 0.28,
      }}
    >
      P
    </span>
  );
}
