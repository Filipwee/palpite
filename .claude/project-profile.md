# Project Profile

🪶 CARREGADO EM TODA SESSÃO. Fonte de verdade do stack do projeto.

---

## Identificação

```yaml
project_name: jogo-do-palpite
project_kind: web
profile_mode: production         # vai virar produto público, não protótipo
languages: [typescript]
```

## Stacks ativos

```yaml
active_stacks:
  - nextjs                       # full-stack (front + Server Actions + Supabase)
```

## Comandos do projeto

```yaml
commands:
  install: npm install
  build:   npm run build
  test:    npm run test -- --run
  lint:    npm run lint
  run_dev: npm run dev
  typecheck: npm run typecheck
  e2e:     npm run e2e
  db_types: npm run db:types
```

## Diretórios convencionados

```yaml
paths:
  backend_root: .                # Server Actions vivem em `actions/`, lógica em `lib/`
  frontend_root: .               # App Router em `app/`, componentes em `components/`
  tests_root: tests              # unit/component
  e2e_root: e2e                  # Playwright
  docs_root: .                   # README + docs/
```

## Convenções de domínio

```yaml
api:
  versioning: none               # sem API REST pública; tudo via Server Actions
  error_format: "discriminated-result"   # { ok: true, data } | { ok: false, error: string }
  pagination: cursor             # se entrar listagem grande no futuro
  auth: cookie-httponly-uuid     # D1: identidade anônima via cookie httpOnly com UUID
                                 # próprio (gerado server-side), NÃO signInAnonymously.
                                 # Substitui supabase-anonymous porque queremos controle
                                 # total da identidade server-side, sem depender da camada
                                 # de Auth do Supabase. rooms.host_id e players.client_id
                                 # são `text` (recebem o UUID do cookie). RLS permissiva
                                 # (leitura pública de rooms/players/rounds); anti-cheat
                                 # estrutural via rounds.status, não via auth. Mutações só
                                 # por Server Action lendo o cookie (httpOnly + secure em
                                 # prod + sameSite=lax). Ver TM-001 e SPEC.md.

data:
  id_strategy: uuid              # gen_random_uuid() no Postgres
  monetary_type: not-applicable  # não há valores monetários
  date_format: iso-8601-utc      # timestamptz no banco, ISO no wire
  guess_value_type: numeric      # palpites são numéricos; scoring "Preço Certo" (D4 — ver convenções)
```

## Plataforma alvo

```yaml
platform:
  os_dev: windows                # ambiente de dev primário do Filipe
  os_prod: container             # Vercel (serverless containers)
  container: none                # Vercel cuida — não Dockerfile
  ci: github-actions
  hosting:
    app: vercel
    db: supabase                 # Postgres + Realtime + Auth
```

## Realtime / WebSocket

```yaml
realtime:
  provider: supabase-realtime    # via postgres_changes
  channel_naming: "room:<room_id>"
  trigger: "router.refresh() do Next em mudanças de rounds/guesses"
  fallback_se_supabase_quebrar: "polling de 5s — TODO ADR-002 se virar problema"
```

Decisão registrada em `.claude/context/adr/ADR-001-realtime-strategy.md`.
**Não usar WebSocket cru (ws, socket.io) — incompatível com Vercel serverless.**

## Segurança — pontos atenção

- RLS habilitado em **todas** as tabelas antes de produção (Nina veta deploy sem isso)
- `SUPABASE_SERVICE_ROLE_KEY` nunca importada em arquivo que possa virar bundle do client (sem prefixo `NEXT_PUBLIC_`)
- Anti-cheat estrutural: política RLS impede leitura de `guesses` enquanto `rounds.status = 'open'`
- LGPD: jogo permite nome do jogador como input livre — Olivia define se exige aceite de termos

## Convenções específicas deste projeto

- Código de sala: 6 chars, alfabeto `A-HJ-NP-Z2-9` (sem 0/O/I/1 ambíguos)
- 1 palpite por jogador por rodada (upsert por `(round_id, player_id)`)
- Pontuação estilo "Preço Certo" (D4) em `lib/scoring.ts` — SUBSTITUI a antiga tabela 100/80/60/20:
  considera só palpites com `guess <= correct_answer`; vence o de MAIOR guess (mais
  próximo sem ultrapassar) e ganha +1 ponto fixo; demais ganham 0; empate exato no guess
  vencedor → menor `submitted_at` vence; se todos ultrapassarem, ninguém pontua. 1 vencedor/rodada.
- Idioma da UI: pt-BR (sem i18n no MVP; estruturar para evoluir com `next-intl` depois)
