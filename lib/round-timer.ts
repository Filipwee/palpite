/**
 * Lógica de prazo de rodada (ADR-002) — partes PURAS, sem I/O.
 *
 * O servidor é a fonte da hora: `rounds.ends_at` é o instante absoluto de
 * término. O cliente apenas deriva o tempo restante a partir dele; nunca é
 * fonte de prazo. A rejeição de palpite tardio é server-side (submit-guess).
 *
 * Estas funções são puras para serem testáveis sem Supabase (PARTE E) e
 * reusáveis pelo componente Timer (PARTE B).
 */

/** Duração padrão da rodada em segundos (D6/PB-002). Sem magic number espalhado. */
export const DURATION_SECONDS = 30;

/**
 * Segundos restantes derivados de `ends_at`, com clamp em [0, duration].
 *
 * @param endsAtMs  instante de término em ms (Date.parse(ends_at))
 * @param nowMs     "agora" em ms (Date.now())
 * @param durationSeconds duração total da rodada (para o clamp superior)
 * @returns inteiro de segundos restantes (ceil), nunca < 0 nem > duration
 */
export function remainingSeconds(
  endsAtMs: number,
  nowMs: number,
  durationSeconds: number = DURATION_SECONDS,
): number {
  if (!Number.isFinite(endsAtMs) || !Number.isFinite(nowMs)) {
    return 0;
  }
  const remainingMs = endsAtMs - nowMs;
  const secs = Math.ceil(remainingMs / 1000);
  if (secs <= 0) return 0;
  if (secs > durationSeconds) return durationSeconds;
  return secs;
}

/** True quando o prazo já passou (now >= ends_at). ends_at null = sem timer (nunca expira). */
export function isExpired(endsAtMs: number | null, nowMs: number): boolean {
  if (endsAtMs === null || !Number.isFinite(endsAtMs)) return false;
  return endsAtMs <= nowMs;
}

/** Nível de urgência visual a partir dos segundos restantes (DS-001). */
export type TimerUrgency = "calm" | "warn" | "urgent";

export function urgencyLevel(secs: number): TimerUrgency {
  if (secs < 5) return "urgent"; // vermelho + pulso + tique (<5s)
  if (secs <= 10) return "warn"; // laranja (5–10s)
  return "calm"; // azul (>10s)
}
