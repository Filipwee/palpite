import { randomUUID } from "node:crypto";

import { cookies } from "next/headers";

/**
 * Identidade anônima do cliente (host ou jogador) via cookie httpOnly (decisão D1 / TM-001).
 *
 * NÃO usa `signInAnonymously` do Supabase — a identidade é um UUID próprio,
 * gerado no servidor e persistido em cookie httpOnly. O mesmo `client_id`
 * serve para `rooms.host_id` e `players.client_id`.
 *
 * DÍVIDA CONSCIENTE (TM-001): o cookie NÃO é assinado (HMAC) no MVP. A identidade
 * é só um identificador, não um segredo de autenticação, e o jogo é efêmero/sem PII
 * de valor. Assinar é recomendável mas não bloqueador — revisar se o jogo virar
 * competitivo com prêmio ou se surgir abuso de spoofing. O risco real (escrita em
 * nome de outro) é mitigado por: cookie httpOnly (JS não lê/escreve) + toda mutação
 * passa por Server Action que lê o cookie server-side, nunca aceitando o id do corpo.
 */

/** Nome do cookie de identidade (constante — sem magic string). */
export const CLIENT_ID_COOKIE = "palpite_cid";

/** ~1 ano em segundos — identidade persiste ao reabrir aba (critério de aceite 7). */
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/** Atributos de segurança do cookie de identidade (TM-001). */
function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  };
}

/**
 * Lê o `client_id` do cookie, sem criar.
 * Seguro em qualquer contexto server-side (Server Component, Server Action, Route Handler).
 *
 * @returns o UUID persistido, ou `null` se o cookie ainda não existe.
 */
export async function getClientId(): Promise<string | null> {
  const store = await cookies();
  return store.get(CLIENT_ID_COOKIE)?.value ?? null;
}

/**
 * Lê o `client_id`; se ausente, gera um UUID novo e o persiste no cookie.
 *
 * IMPORTANTE: escrever cookie só funciona em **Server Action** ou **Route Handler**.
 * Em **Server Component** a escrita é ignorada/lança pelo Next — use `getClientId()`
 * (somente leitura) nesses contextos. Garanta que a criação da identidade aconteça
 * num fluxo de mutação (ex.: action de criar/entrar em sala).
 *
 * @returns o UUID existente ou recém-criado.
 */
export async function getOrCreateClientId(): Promise<string> {
  const store = await cookies();
  const existing = store.get(CLIENT_ID_COOKIE)?.value;
  if (existing) {
    return existing;
  }

  const id = randomUUID();
  store.set(CLIENT_ID_COOKIE, id, cookieOptions());
  return id;
}
