# TM-001: Identidade por cookie httpOnly + RLS do Supabase (TM curto)
Data: 2026-06-09 | Autor: Nina (security) | Brief: PB-001
ADR relacionado: ADR-001 (realtime)

## Superfície
- Identidade anônima persistida em **cookie httpOnly** (UUID próprio, gerado no servidor)
  para host (`rooms.host_id`) e jogador (`players.client_id`), ambos `text`.
- Banco Supabase Postgres exposto via PostgREST com **RLS** + Realtime (`postgres_changes`).
- `SUPABASE_SERVICE_ROLE_KEY` usada apenas no servidor (Server Actions).

## STRIDE relevante
Aplicáveis: **Spoofing** (forjar identidade de outro jogador/host), **Tampering**
(alterar score/palpite de terceiro), **Information disclosure** (ler palpite alheio
antes do reveal; vazar service role key). DoS e Repudiation são baixos no MVP
(jogo efêmero, sem dado sensível); Elevation of privilege endereçado via RLS + server-only key.

## Riscos
- **[Alto] Information disclosure — palpite vazado antes do reveal.** Anti-cheat é o
  coração do jogo. → Política RLS em `guesses`: `SELECT` permitido **apenas** quando o
  `round` correspondente tem `status = 'closed'`. Enquanto `open`, leitura bloqueada
  para todos (inclusive via Realtime). INSERT/UPDATE de palpite só via Server Action
  (service role), validado por cookie.
- **[Alto] Information disclosure — `SUPABASE_SERVICE_ROLE_KEY` no bundle do client.**
  → Nunca importar a key em arquivo alcançável pelo client; sem prefixo `NEXT_PUBLIC_`;
  uso restrito a `lib/supabase/server.ts` e `actions/*`. Regra de coding-standards reforçada.
- **[Médio] Spoofing — forjar `client_id`/`host_id` de outro.** UUID é só um identificador,
  não um segredo de autenticação. Como RLS é permissiva (leitura pública de rooms/players/rounds),
  o risco real é **escrita** em nome de outro. → Cookie **httpOnly** (JS não lê/escreve),
  e toda mutação passa por Server Action que lê o cookie server-side; o client nunca envia
  o id no corpo. Para o MVP, **assinar o cookie é recomendável mas não bloqueador**
  (jogo efêmero, sem dado de valor): registrar como dívida consciente.
- **[Médio] Tampering — manipular score direto no banco.** → Score só é escrito por
  Server Action no fechamento da rodada (service role); RLS bloqueia UPDATE de `players`
  pelo anon role.
- **[Baixo] CSRF em Server Actions.** Next.js já protege Server Actions com verificação
  de origin/token; manter SameSite no cookie reduz ainda mais.

## Atributos exigidos do cookie de identidade
- `httpOnly: true` (JS não acessa — protege contra XSS exfiltrar a identidade)
- `secure: true` em produção (só HTTPS; Vercel é HTTPS)
- `sameSite: 'lax'` (suficiente — fluxo é navegação normal, não cross-site embed)
- `path: '/'`, `maxAge` longo (identidade de sessão de jogo persiste ao reabrir aba)
- Assinatura/HMAC: **recomendada, não exigida no MVP** → dívida consciente.

## Mitigações exigidas (bloqueiam merge se ausentes)
- [ ] RLS habilitado em **todas** as tabelas (`rooms`, `players`, `rounds`, `guesses`) antes do deploy.
- [ ] Política `guesses SELECT` condicionada a `rounds.status = 'closed'` (anti-cheat estrutural).
- [ ] `guesses`/`players.score` sem UPDATE pelo anon role — só via service role na Server Action.
- [ ] `SUPABASE_SERVICE_ROLE_KEY` fora de qualquer código que vire bundle client (sem `NEXT_PUBLIC_`).
- [ ] Cookie de identidade com `httpOnly + secure (prod) + sameSite=lax`.
- [ ] Todo input validado server-side com Zod (guess numérico, código de sala, nome).

## Dívida consciente aceita
- Cookie **não assinado** no MVP: aceito porque a identidade não protege dado de valor
  (jogo efêmero, sem PII relevante além do nome livre) → revisar se o jogo virar competitivo
  com prêmio ou se surgir abuso de spoofing.
- Nome de jogador como input livre (possível conteúdo ofensivo): fora do escopo MVP.

## LGPD (aplicável — input de nome livre)
- Dados pessoais: apenas **nome de exibição** (input livre, pode ser apelido). Sem email/CPF/PII sensível.
- Base legal: legítimo interesse (jogo casual sem cadastro). Olivia decide se exige aceite de termos.
- Retenção: dados de sala são efêmeros; definir limpeza (ex: TTL/cron) — dívida pós-MVP.

## Dependências escaneadas
- Pendente: `npm audit` após scaffold (Etapa 1). Nenhuma dependência nova além da stack aprovada.

## Sinalizações para o time
- **Lucas**: ler cookie server-side em toda Server Action; nunca aceitar `client_id`/`host_id` do corpo.
- **Sergio**: codificar a política `guesses SELECT closed` no schema/migration (TASK-003).
- **Otávio**: no review, grep por `SERVICE_ROLE_KEY` em arquivos client; verificar cookie flags.
- **Téo**: confirmar RLS ON em produção antes de liberar deploy (gate).

## Próximo passo prático
👉 Sem Crítico/Alto não-endereçado bloqueando o Discovery. As mitigações exigidas entram como
critério das TASKs 003/004. Pronto para a Etapa 1 após o de-acordo do Filipe.
