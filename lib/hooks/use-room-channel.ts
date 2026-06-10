"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

/**
 * Assina o canal Realtime da sala (ADR-001) e dispara router.refresh() quando o
 * estado server-side muda — assim as telas re-buscam getRoomState sem refresh
 * manual. NÃO monta estado no client (anti-cheat: o client nunca lê
 * correct_answer nem guesses de round 'open'); só reage ao evento re-executando
 * o Server Component.
 *
 * O que assinamos no canal `room:<roomId>` (postgres_changes):
 *  - rooms  : filtro id=eq.<roomId>          → mudança de fase da sala
 *  - players: filtro room_id=eq.<roomId>     → entrada/saída de jogador (lobby +
 *             denominador "de Y" do host atualizam ao alguém entrar; join-room
 *             escreve só em players, então sem isto o lobby não atualizaria live)
 *  - rounds : filtro room_id=eq.<roomId>     → abrir/fechar rodada E o contador
 *             guess_count (ADR-004). O reveal (status open→closed) chega aqui:
 *             dispara refresh e get-room-state passa a revelar resposta+palpites.
 *  - guesses: SEM filtro de coluna do nosso lado; a RLS (D3) já decide a entrega.
 *             Enquanto 'open' nenhum INSERT de guesses chega (anti-cheat); após
 *             'closed' os eventos chegam. Mantemos a subscription porque é barata
 *             e cobre qualquer mudança em guesses pós-reveal.
 *
 * Debounce leve (~200ms) coalesce rajadas (vários palpites simultâneos → 1 refresh).
 *
 * Fallback (ADR-001 / TASK-008b): se o canal não atingir 'SUBSCRIBED' em
 * FALLBACK_CONNECT_MS, liga um polling de 5s (router.refresh()) — degradação
 * graciosa quando o Realtime não conecta. O polling é desligado se/quando o
 * canal conectar.
 */

const DEBOUNCE_MS = 200;
const FALLBACK_CONNECT_MS = 6000;
const POLL_INTERVAL_MS = 5000;

export function useRoomChannel(roomId: string | null | undefined): void {
  const router = useRouter();

  React.useEffect(() => {
    if (!roomId) return;

    const supabase = createClient();
    const channel = supabase.channel(`room:${roomId}`);

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let disposed = false;

    const scheduleRefresh = () => {
      if (disposed) return;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        router.refresh();
      }, DEBOUNCE_MS);
    };

    const stopPolling = () => {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    const startPolling = () => {
      if (pollTimer || disposed) return;
      pollTimer = setInterval(() => {
        router.refresh();
      }, POLL_INTERVAL_MS);
    };

    channel
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rooms", filter: `id=eq.${roomId}` },
        scheduleRefresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players", filter: `room_id=eq.${roomId}` },
        scheduleRefresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rounds", filter: `room_id=eq.${roomId}` },
        scheduleRefresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "guesses" },
        scheduleRefresh,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          // Conectou: cancela o fallback e desliga qualquer polling ativo.
          if (fallbackTimer) {
            clearTimeout(fallbackTimer);
            fallbackTimer = null;
          }
          stopPolling();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          // Reconexão básica: o supabase-js já tenta reconectar sozinho; enquanto
          // isso, garantimos atualização via polling de fallback.
          startPolling();
        }
      });

    // Se não conectar dentro da janela, ativa o polling de fallback (ADR-001).
    fallbackTimer = setTimeout(() => {
      startPolling();
    }, FALLBACK_CONNECT_MS);

    return () => {
      disposed = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      if (fallbackTimer) clearTimeout(fallbackTimer);
      stopPolling();
      void supabase.removeChannel(channel);
    };
  }, [roomId, router]);
}
