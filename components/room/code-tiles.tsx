"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Código da sala em "tiles" estilo OTP (DS — lobby): cada caractere em um
 * quadradinho mono grande com glow verde neon, fácil de ler e compartilhar.
 * Botão "Copiar" integrado. Só visual — não altera a lógica da sala.
 */
export function CodeTiles({
  code,
  className,
}: {
  code: string;
  className?: string;
}) {
  const chars = code.toUpperCase().split("");
  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <span className="text-xs font-medium uppercase tracking-[0.2em] text-primary-700">
        Código da sala
      </span>
      <div
        className="flex gap-1.5 sm:gap-2"
        aria-label={`Código da sala: ${chars.join(" ")}`}
      >
        {chars.map((ch, i) => (
          <span
            // posição estável: o código não muda durante o lobby
            key={`${i}-${ch}`}
            aria-hidden
            className="pc-code-tile flex h-12 w-9 items-center justify-center rounded-xl font-mono text-2xl font-extrabold tabular-nums sm:h-14 sm:w-11 sm:text-3xl"
          >
            {ch}
          </span>
        ))}
      </div>
      <CopyCodeButton code={code} />
    </div>
  );
}

function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="gap-1.5 border-primary-100 text-primary-700 hover:bg-primary-50"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code.toUpperCase());
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          // clipboard indisponível: ignora (o código está visível na tela)
        }
      }}
    >
      {copied ? "Copiado! ✓" : "Copiar código"}
    </Button>
  );
}
