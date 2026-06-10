/**
 * Feedback sonoro sintético via Web Audio API (DS-001 / PB-002 R3).
 *
 * - Zero assets: tons gerados por OscillatorNode em runtime.
 * - O AudioContext só é criado/retomado após o PRIMEIRO gesto do usuário
 *   (política de autoplay do browser — R3 #13). Chame `unlockSound()` num
 *   handler de clique antes de esperar áudio.
 * - Mute persistido em localStorage (`palpite_muted`); padrão LIGADO.
 * - Só roda no browser; chamadas no servidor são no-op seguro.
 */

const MUTE_KEY = "palpite_muted";

let ctx: AudioContext | null = null;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

/** Lê a preferência de mudo. Padrão: NÃO mudo (som ligado). */
export function isMuted(): boolean {
  if (!isBrowser()) return true;
  return window.localStorage.getItem(MUTE_KEY) === "1";
}

/** Persiste a preferência de mudo e retorna o novo estado. */
export function setMuted(muted: boolean): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
}

/**
 * Cria/retoma o AudioContext. Deve ser chamado dentro de um gesto do usuário
 * (clique) para satisfazer a política de autoplay.
 */
export function unlockSound(): void {
  if (!isBrowser()) return;
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
  } catch {
    // Áudio indisponível: silenciosamente ignora (feedback sonoro é opcional).
  }
}

/** Toca uma sequência de tons. No-op se mudo ou contexto indisponível. */
function play(notes: Array<{ freq: number; start: number; dur: number; gain?: number }>): void {
  if (!isBrowser() || isMuted()) return;
  unlockSound();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const n of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = n.freq;
    const peak = n.gain ?? 0.08;
    gain.gain.setValueAtTime(0.0001, now + n.start);
    gain.gain.exponentialRampToValueAtTime(peak, now + n.start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + n.start);
    osc.stop(now + n.start + n.dur + 0.02);
  }
}

/** Clique seco em ações primárias. */
export function playClick(): void {
  play([{ freq: 440, start: 0, dur: 0.06 }]);
}

/** Confirmação ascendente ao enviar palpite. */
export function playSubmit(): void {
  play([
    { freq: 523, start: 0, dur: 0.08 },
    { freq: 784, start: 0.08, dur: 0.1 },
  ]);
}

/** Tique suave por segundo nos últimos 5s. Discreto. */
export function playTick(): void {
  play([{ freq: 880, start: 0, dur: 0.04, gain: 0.05 }]);
}

/** Fanfarra curta no reveal do ranking. */
export function playReveal(): void {
  play([
    { freq: 523, start: 0, dur: 0.1 },
    { freq: 659, start: 0.1, dur: 0.1 },
    { freq: 784, start: 0.2, dur: 0.12 },
    { freq: 1047, start: 0.32, dur: 0.18 },
  ]);
}
