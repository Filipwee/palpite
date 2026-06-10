# ADR-001: Estratégia de Realtime — Supabase Realtime sobre WebSocket cru
Data: 2026-06-09
Status: aceito

## Contexto

O Jogo do Palpite é multiplayer: vários jogadores numa sala precisam ver, em
tempo real, mudanças de estado (pergunta aberta, palpites enviados, rodada
encerrada com ranking). O target de hosting é **Vercel** (Next.js serverless).

Forças em jogo:
- **Restrição de plataforma**: Vercel Serverless Functions são stateless e têm
  timeout de 10–300s. Não suportam WebSocket persistente bidirecional — uma
  conexão WS exige processo long-running.
- **Custo operacional**: Filipe quer um stack simples de operar; ideal é
  evitar segundo host só para WS.
- **Prazo**: MVP curto. Soluções com infraestrutura adicional adiariam o launch.
- **Acoplamento de dados**: o estado já está/estará no Postgres (Supabase). Um
  caminho de notificação independente do banco geraria desvio entre verdade do
  banco e UI.

Por que agora? Decisão precisa preceder qualquer código de comunicação client↔server
em tempo real, porque influencia o shape de Server Actions, do schema e do hosting.

## Decisão

Adotar **Supabase Realtime** (`postgres_changes` em canais por sala) como mecanismo
único de propagação de eventos para clientes. UI reage com `router.refresh()` do
Next, re-rodando Server Components com dado fresco do Postgres.

Operacionalmente:
- Browser abre WSS direto com `wss://<projeto>.supabase.co/realtime/v1` (não passa pela Vercel)
- Canal nomeado `room:<room_id>` filtra eventos das tabelas `rounds` e `guesses` pelo `room_id`
- Servidor (Server Actions) muda o estado no Postgres; o evento de mudança é o trigger; a UI dos demais clientes refresca

## Alternativas consideradas

### Opção A: WebSocket cru (`ws` / `socket.io`) num servidor Node próprio
- **Vantagens**: controle total do protocolo, latência potencialmente menor
- **Desvantagens**: incompatível com Vercel; exigiria segundo host (Fly.io/Railway), CI/CD próprio, monitoramento separado, sincronização manual com Postgres
- **Custo de reverter**: alto — muda hosting e adiciona componente operacional
- **Descartada porque**: contradiz a escolha de Vercel e dobra a superfície operacional para um MVP

### Opção B: Pusher Channels (managed pub/sub)
- **Vantagens**: maduro, free tier viável (200 conexões / 200k msgs/dia), independente do banco
- **Desvantagens**: introduz segunda fonte de eventos (cliente publica? servidor publica? quem é fonte de verdade?), risco de divergência banco ↔ canal, custo cresce rápido se o jogo viralizar
- **Custo de reverter**: médio — trocar cliente realtime é localizado
- **Descartada porque**: Supabase já está no stack e dá realtime nativo; adicionar Pusher seria mais um vendor sem ganho técnico

### Opção C: Ably (managed pub/sub mais robusto)
- **Vantagens**: free tier muito generoso (6M msgs/mês), QoS configurável
- **Desvantagens**: mesma crítica da Opção B (segunda fonte de eventos)
- **Custo de reverter**: médio
- **Descartada porque**: idem

### Opção D: Polling HTTP (Server Component com `dynamic = "force-dynamic"` e refresh manual)
- **Vantagens**: zero infra adicional, mais simples
- **Desvantagens**: latência ruim (precisa intervalo de 1–3s para sentir "tempo real"), custo de Vercel Functions cresce linearmente com jogadores ativos, UX inferior em momento de "fechar rodada"
- **Custo de reverter**: baixo — manter polling como fallback é trivial
- **Descartada como solução principal**, **mantida como fallback** (ver Consequências)

## Consequências

**Positivas**:
- Zero vendor adicional além dos já planejados
- Postgres é fonte única de verdade — UI sempre lê do banco após evento
- Browser → Supabase Realtime é WSS direto: latência baixa, não consome Vercel Functions
- RLS protege canais também (Supabase Realtime respeita policies de SELECT)

**Negativas / Trade-offs**:
- Acoplamento ao Supabase Realtime — migrar para outro DB no futuro envolveria mais que trocar driver
- `postgres_changes` tem limite de eventos/segundo no free tier do Supabase (200 msgs/s no free, 500/s no pro). Para escala de várias centenas de salas concorridas, revisitar.
- `router.refresh()` re-renderiza componentes Server da rota inteira — se houver query pesada, pode ser custoso. Mitigar com `unstable_cache` em queries não-realtime e `Suspense` granular.

**Riscos**:
- Indisponibilidade do Supabase = jogo para de atualizar em tempo real. Mitigação: implementar polling de 5s como fallback no client (TODO em TASK-008) — quando o canal Realtime falhar conectar/reconectar, ativar `setInterval` curto.
- Se o jogo crescer e cada sala virar muito ativa, custo do Supabase escala. Revisar quando passar de 100 salas simultâneas em dia normal.

## Revisão futura

Revisitar esta ADR se:
- Latência percebida no encerramento de rodada > 1.5s em condições normais
- Volume mensal ultrapassar 1M de eventos `postgres_changes`
- Surgir necessidade de comunicação direta cliente↔cliente (P2P, sem passar pelo banco)

## Tarefas geradas

- [ ] TASK-008: Implementar hook `useRoomChannel(roomId)` com subscribe a `rounds` e `guesses`
- [ ] TASK-008b: Fallback de polling 5s quando canal Realtime falhar 3x consecutivas
- [ ] TASK-003: Habilitar Realtime nas tabelas `rounds` e `guesses` na migration inicial (`alter publication supabase_realtime add table rounds, guesses`)
- [ ] TASK-013: Documentar limites de free tier do Supabase Realtime no README

---
*Autor: Sergio (architect), com input técnico de Téo (SRE) | Indexado por Iris em architecture.md*
