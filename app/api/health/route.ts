/**
 * Health check para monitoramento de prontidão (Vercel / uptime externo).
 *
 * Contrato: GET /api/health -> 200 { ok: true, ts }
 *
 * Decisão (Téo, SRE): retorno ESTÁTICO, sem tocar o banco. Razões:
 *  - Não importa `SUPABASE_SERVICE_ROLE_KEY` nem qualquer segredo (TM-001).
 *  - Um ping ao Supabase acoplaria a saúde da app à saúde do banco managed;
 *    para um liveness check isso é ruído (Supabase já tem status próprio).
 *    Se no futuro quisermos um readiness real (app + banco), criar
 *    `/api/health/db` separado com o cliente anon — fora do MVP.
 *  - Sem PII, sem estado, sem dependência externa: rápido e à prova de falha.
 *
 * `force-dynamic` + `revalidate = 0` garantem que a rota não seja servida de
 * cache estático — o monitor precisa de uma resposta viva a cada chamada.
 */
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export function GET() {
  return NextResponse.json(
    { ok: true, ts: new Date().toISOString() },
    { status: 200 },
  );
}
