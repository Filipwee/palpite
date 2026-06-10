import { cn } from "@/lib/utils";

interface ChipPlayer {
  id: string;
  name: string;
}

/** Cores do avatar, alternando verde/laranja (DS — lobby). */
const AVATAR_COLORS = ["#22c55e", "#f97316"] as const;

/** Inicial do nome em maiúscula (fallback "?" se vazio). */
function initialOf(name: string): string {
  const trimmed = name.trim();
  const first = trimmed.charAt(0);
  return first === "" ? "?" : first.toUpperCase();
}

/**
 * Lista de jogadores do lobby como chips arredondados com avatar circular
 * (inicial em verde/laranja alternados). Cada chip entra com pop quando o
 * jogador chega (realtime dispara refresh). Só visual.
 */
export function PlayerChips({
  players,
  className,
}: {
  players: ChipPlayer[];
  className?: string;
}) {
  return (
    <ul className={cn("flex flex-wrap justify-center gap-2", className)}>
      {players.map((p, i) => {
        const color = AVATAR_COLORS[i % AVATAR_COLORS.length] ?? AVATAR_COLORS[0];
        return (
          <li
            key={p.id}
            className="pc-chip-in flex items-center gap-2 rounded-full border border-primary-100 bg-secondary/60 py-1 pl-1 pr-3.5 text-sm font-medium text-foreground"
          >
            <span
              aria-hidden
              className="pc-avatar flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold"
              style={{ backgroundColor: color }}
            >
              {initialOf(p.name)}
            </span>
            <span className="max-w-[10rem] truncate">{p.name}</span>
          </li>
        );
      })}
    </ul>
  );
}
