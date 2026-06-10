/**
 * Sorteio de perguntas (PIVOT PB-003) — partes PURAS, sem I/O.
 *
 * O servidor lê o banco `questions` e os question_id já usados na sala e decide
 * qual pergunta abrir. A regra "sem repetição na sala" e a seleção são isoladas
 * aqui para serem testáveis sem Supabase (a action faz só o I/O em volta).
 */

export interface QuestionCandidate {
  id: string;
  prompt: string;
  answer: number;
  unit: string | null;
}

/**
 * Remove do pool as perguntas já usadas na sala (por id).
 * Defensivo: ignora ids nulos/duplicados na lista de usados.
 */
export function filterUnusedQuestions(
  all: QuestionCandidate[],
  usedIds: readonly (string | null | undefined)[],
): QuestionCandidate[] {
  const used = new Set(usedIds.filter((id): id is string => id != null));
  return all.filter((q) => !used.has(q.id));
}

/**
 * Escolhe uma pergunta do pool de não-usadas. `rnd` em [0,1) é injetável para
 * testes determinísticos (default Math.random). Retorna null se o pool está vazio
 * (banco esgotado para a sala) — a action traduz em "Acabaram as perguntas".
 */
export function pickQuestion(
  pool: QuestionCandidate[],
  rnd: () => number = Math.random,
): QuestionCandidate | null {
  if (pool.length === 0) return null;
  const idx = Math.floor(rnd() * pool.length);
  // clamp defensivo caso rnd() retorne exatamente 1 ou valor fora de faixa.
  const safeIdx = Math.min(Math.max(idx, 0), pool.length - 1);
  // pool não está vazio e safeIdx está em faixa, mas noUncheckedIndexedAccess
  // exige o fallback explícito.
  return pool[safeIdx] ?? null;
}

/**
 * Enunciado para snapshot/exibição: anexa a unidade entre parênteses quando há.
 * Ex.: prompt "Qual a população do Brasil?" + unit "milhões" =>
 *      "Qual a população do Brasil? (milhões)".
 */
export function formatQuestionSnapshot(q: {
  prompt: string;
  unit: string | null;
}): string {
  return q.unit ? `${q.prompt} (${q.unit})` : q.prompt;
}
