/**
 * Clientes Supabase para o SERVIDOR (Server Components e Server Actions).
 *
 * Dois clientes, propósitos distintos — NÃO confundir:
 *
 *  1. createClient()        — chave ANON, lê os cookies do Next.
 *                             Sujeito a RLS (respeita as policies de SELECT, D3).
 *                             Use para LEITURA em Server Components / actions de leitura.
 *
 *  2. createServiceClient() — chave SERVICE_ROLE, BYPASSA RLS.
 *                             Use SOMENTE para MUTAÇÕES server-side (criar sala,
 *                             entrar, submeter palpite, fechar rodada, escrever score).
 *                             NUNCA é alcançável pelo client: este módulo é server-only
 *                             e a key não tem prefixo NEXT_PUBLIC_ (TM-001, risco Alto).
 *
 * A separação existe porque o modelo de segurança (migration 002) NÃO concede
 * escrita a anon/authenticated — toda mutação precisa do service_role, e o
 * service_role precisa ficar trancado no servidor.
 */
import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

import type { Database } from '@/types/db';

/**
 * Cliente server com chave ANON, integrado aos cookies do Next.
 * Sujeito a RLS — não enxerga guesses de round 'open' (D3).
 */
export async function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      'Supabase: faltam NEXT_PUBLIC_SUPABASE_URL e/ou NEXT_PUBLIC_SUPABASE_ANON_KEY (ver .env.example).',
    );
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // setAll chamado de um Server Component (onde set não é permitido).
          // Seguro ignorar: o refresh de sessão é tratado pelo middleware/actions.
        }
      },
    },
  });
}

/**
 * Cliente com SERVICE_ROLE — bypassa RLS. SERVER-ONLY.
 *
 * Use apenas em Server Actions para mutações. Não persiste sessão nem usa
 * cookies (atua como ator confiável do servidor, não como um usuário).
 */
export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      'Supabase (service): faltam NEXT_PUBLIC_SUPABASE_URL e/ou SUPABASE_SERVICE_ROLE_KEY (ver .env.example). Esta key é server-only — nunca exponha ao client.',
    );
  }

  return createSupabaseClient<Database>(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
