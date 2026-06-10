/**
 * Cliente Supabase para o BROWSER (Client Components, hooks Realtime).
 *
 * Usa apenas variáveis públicas (NEXT_PUBLIC_*). NUNCA importe aqui a
 * SUPABASE_SERVICE_ROLE_KEY — este arquivo vira bundle do client e expor a
 * service role é o risco Alto do TM-001 (Information disclosure).
 *
 * Sob a chave anon, este cliente está sujeito a RLS: só lê o que as policies
 * de SELECT permitem (em particular, não lê `guesses` de round 'open' — D3).
 */
import { createBrowserClient } from '@supabase/ssr';

import type { Database } from '@/types/db';

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      'Supabase: faltam NEXT_PUBLIC_SUPABASE_URL e/ou NEXT_PUBLIC_SUPABASE_ANON_KEY (ver .env.example).',
    );
  }

  return createBrowserClient<Database>(url, anonKey);
}
