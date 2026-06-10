/**
 * Regra de pontuação "Preço Certo" (decisão D4 / SPEC "Regras de negócio críticas").
 *
 * Ao fechar a rodada:
 *  1. Considera APENAS palpites com `value <= correctAnswer` (não ultrapassaram).
 *  2. Entre esses, vence o de MAIOR `value` (mais próximo sem passar).
 *  3. Empate exato no `value` vencedor → vence quem enviou primeiro (menor `submittedAt`).
 *  4. Se NENHUM palpite respeita `value <= correctAnswer`, ninguém vence.
 *
 * Há sempre, no máximo, UM vencedor por rodada. O vencedor ganha
 * `POINTS_PER_ROUND` pontos; os demais ganham 0.
 *
 * Função pura: sem I/O, sem dependência de Supabase. A persistência do score
 * acumulado é responsabilidade da Server Action (Etapa 4).
 */

/** Pontos fixos atribuídos ao vencedor da rodada. Parametrizável por decisão de produto (D4 = 1). */
export const POINTS_PER_ROUND = 1;

export interface Guess {
  playerId: string;
  value: number;
  /** ISO-8601 UTC (timestamptz no banco). Usado para desempate. */
  submittedAt: string;
}

export interface RoundResult {
  /** Id do jogador vencedor, ou `null` se ninguém pontuou. */
  winnerId: string | null;
  /** Pontos atribuídos ao vencedor (0 quando não há vencedor). */
  points: number;
}

/**
 * Calcula o vencedor de uma rodada segundo a regra "Preço Certo".
 *
 * @param guesses lista de palpites da rodada (pode estar vazia)
 * @param correctAnswer resposta correta da pergunta
 */
export function computeRoundWinner(
  guesses: Guess[],
  correctAnswer: number,
): RoundResult {
  const noWinner: RoundResult = { winnerId: null, points: 0 };

  // 1. Filtra palpites que não ultrapassaram.
  const eligible = guesses.filter((g) => g.value <= correctAnswer);
  if (eligible.length === 0) {
    return noWinner;
  }

  // 2/3. Escolhe maior value; empate → menor submittedAt.
  const winner = eligible.reduce((best, current) => {
    if (current.value > best.value) return current;
    if (current.value === best.value && current.submittedAt < best.submittedAt) {
      return current;
    }
    return best;
  });

  return { winnerId: winner.playerId, points: POINTS_PER_ROUND };
}

/**
 * Mínimo de jogadores para o encerramento antecipado valer. Com 1 jogador
 * (host sozinho), um único palpite NÃO encerra a rodada — ela espera o timer.
 * O early-close só faz sentido quando há disputa (≥ 2 jogadores).
 */
export const MIN_PLAYERS_FOR_EARLY_CLOSE = 2;

/**
 * Critério de encerramento antecipado (M1): a rodada fecha quando TODOS os
 * jogadores já palpitaram — mas só com ≥ 2 jogadores na sala. Função pura
 * (testável sem I/O) — a contagem de palpites e de jogadores vem do servidor.
 *
 * Por que exigir ≥ 2: um único jogador (ex.: host sozinho) palpitando não deve
 * encerrar a rodada na hora; ela aguarda o timer. Só encerra cedo quando há
 * disputa e todos enviaram (decisão do Filipe).
 *
 * Usa `>=` (e não `===`) por robustez: se por qualquer corrida o contador passar
 * o total, ainda fecha.
 *
 * @param guessCount  nº de jogadores que já enviaram palpite (rounds.guess_count)
 * @param playerCount nº de jogadores na sala (inclui o host — M3)
 */
export function allPlayersGuessed(
  guessCount: number,
  playerCount: number,
): boolean {
  if (playerCount < MIN_PLAYERS_FOR_EARLY_CLOSE) return false;
  return guessCount >= playerCount;
}
