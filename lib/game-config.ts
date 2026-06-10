/**
 * Configuração de jogo — partes PURAS, sem I/O e SEM 'use server'.
 *
 * Vive em lib/ (não em actions/) por dois motivos:
 *  - arquivos 'use server' só podem exportar funções async (memória do projeto);
 *  - estas constantes/funções precisam ser importadas TANTO pela UI (client)
 *    QUANTO pela validação/actions (server). Um módulo neutro serve aos dois.
 *
 * Feature "número de rodadas + tela de campeão" (PB-005 / ADR-006).
 */

/**
 * Opções de número de rodadas que o host pode escolher ao criar a sala.
 * 3 = curto, 5 = médio (default), 10 = longo. Todas cabem no seed atual de 11
 * perguntas (migration 007), então nenhuma escolha esgota o banco em jogo normal.
 *
 * `as const` + tupla: o tipo `RoundOption` é exatamente 3 | 5 | 10 — usado pela
 * validação (z.union de literais) e pela UI (renderiza um botão por opção).
 */
export const ROUND_OPTIONS = [3, 5, 10] as const;

export type RoundOption = (typeof ROUND_OPTIONS)[number];

/** Default sensato quando o host não escolhe explicitamente (médio). */
export const DEFAULT_TOTAL_ROUNDS: RoundOption = 5;

/** Type guard: o valor é uma das opções permitidas? */
export function isRoundOption(value: number): value is RoundOption {
  return (ROUND_OPTIONS as readonly number[]).includes(value);
}

/**
 * O jogo terminou? Pura — testável sem I/O.
 *
 * Critério: o nº de rodadas JOGADAS (rounds 'closed' = apuradas) atingiu o alvo
 * escolhido pelo host. Usa `>=` (não `===`) por robustez: se por qualquer corrida
 * o contador passar o alvo, ainda considera terminado.
 *
 * NÃO cobre o caso de esgotamento do banco de perguntas ANTES do alvo — esse é
 * tratado no fluxo de início de rodada (start-round), que finaliza graciosamente
 * quando não há próxima pergunta. Aqui só respondemos sobre a contagem de rodadas.
 *
 * @param roundsPlayed nº de rodadas já apuradas (status 'closed') na sala
 * @param totalRounds  alvo escolhido pelo host (rooms.total_rounds)
 */
export function isGameFinished(
  roundsPlayed: number,
  totalRounds: number,
): boolean {
  return roundsPlayed >= totalRounds;
}

/**
 * Seleção de campeão(ões) para a tela de fim de jogo (PB-005).
 *
 * Regra de produto (decisão do Filipe / Olivia): campeão é quem tem o MAIOR
 * score acumulado. EMPATE de score no topo → CO-CAMPEÕES (todos os empatados
 * recebem o título e o troféu). Não há desempate por outro critério para o
 * TÍTULO — num jogo casual, empate é empate.
 *
 * A ordem de EXIBIÇÃO da lista completa (não o título) é: score desc e, em
 * empate, `joinedAt` asc (estável, determinístico, já disponível em players).
 * Os chamadores que já recebem players ordenados podem ignorar `joinedAt`.
 *
 * Pura: recebe os jogadores, devolve { champions, ranking }. Sem I/O.
 *
 * @returns
 *   - `ranking`: todos os jogadores ordenados para exibição (pódio + lista).
 *   - `champions`: subconjunto com o score máximo (1+ em caso de empate).
 *   - `topScore`: o score máximo (0 se não há jogadores).
 */
export interface FinalStandingPlayer {
  id: string;
  name: string;
  score: number;
  /** ISO-8601; só usado como desempate ESTÁVEL da ordem de exibição. */
  joinedAt?: string;
}

export interface FinalStandings {
  ranking: FinalStandingPlayer[];
  champions: FinalStandingPlayer[];
  topScore: number;
}

export function computeFinalStandings(
  players: readonly FinalStandingPlayer[],
): FinalStandings {
  const ranking = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    // Empate de score: ordem estável por entrada (joinedAt asc), se disponível.
    const aJ = a.joinedAt ?? "";
    const bJ = b.joinedAt ?? "";
    if (aJ < bJ) return -1;
    if (aJ > bJ) return 1;
    return 0;
  });

  const topScore = ranking[0]?.score ?? 0;
  // Campeões: todos com o score máximo. Lista vazia se não há jogadores.
  const champions = ranking.filter((p) => p.score === topScore && ranking.length > 0);

  return { ranking, champions, topScore };
}
