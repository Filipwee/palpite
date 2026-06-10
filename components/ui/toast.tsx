"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Toast caseiro (0 dependências — decisão Filipe sobre não instalar sonner).
 *
 * Toast efêmero com aria-live="polite" (não rouba foco). Some sozinho após
 * `durationMs`. A animação de entrada (pc-toast-in) é decorativa e cai no
 * fallback de prefers-reduced-motion (aparece sem slide). O conteúdo
 * persistente do feedback continua vivendo no próprio formulário (DS-002 §4) —
 * este toast é o "tempero", não a única fonte da informação.
 */
export function Toast({
  show,
  children,
  durationMs = 2200,
  onHide,
  className,
}: {
  show: boolean;
  children: React.ReactNode;
  durationMs?: number;
  onHide?: () => void;
  className?: string;
}) {
  const [visible, setVisible] = React.useState(show);
  const onHideRef = React.useRef(onHide);
  onHideRef.current = onHide;

  React.useEffect(() => {
    if (!show) {
      setVisible(false);
      return;
    }
    setVisible(true);
    const id = window.setTimeout(() => {
      setVisible(false);
      onHideRef.current?.();
    }, durationMs);
    return () => window.clearTimeout(id);
  }, [show, durationMs]);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4"
    >
      {visible ? (
        <div
          className={cn(
            "pc-toast-in pc-shadow-card flex items-center gap-2 rounded-full border border-primary-100 bg-card px-4 py-2 text-sm font-medium",
            className,
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

/** Checkmark SVG animado (stroke-dashoffset). Estático em reduced-motion. */
export function AnimatedCheck({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={cn("size-4 text-success", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        className="pc-check-path"
        d="M5 13l4 4L19 7"
        style={{
          strokeDasharray: 24,
          strokeDashoffset: 24,
          animation: "pc-check-draw 0.3s ease-out forwards",
        }}
      />
    </svg>
  );
}
