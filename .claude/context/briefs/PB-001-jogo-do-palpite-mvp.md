# PB-001: Jogo do Palpite — MVP multiplayer (brief curto)
Data: 2026-06-09 | Autor: Olivia (product-manager) | Solicitante: Filipe

## Problema
Grupos (amigos, sala de aula, equipe) querem jogar um jogo de adivinhação numérica
ao vivo, no estilo "Preço Certo": um anfitrião lança uma pergunta com resposta
numérica e cada participante arrisca um palpite. Hoje isso depende de um protótipo
frágil no Replit. Precisamos de uma versão de produção, em tempo real, sem cadastro,
que qualquer pessoa entre com um código de sala e jogue do celular.

## Quem usa
- **Host**: cria a sala, lança perguntas, encerra rodadas, vê o placar. 1 por sala.
- **Jogador**: entra com código + nome, envia 1 palpite por rodada, vê o ranking ao final.
- **NÃO é alvo**: usuário que quer histórico persistente, login, perfil ou ranking global.

## Hipótese
Acreditamos que um jogo de palpite numérico em tempo real, sem fricção de cadastro
→ fará grupos jogarem várias rodadas seguidas → medido por nº de rodadas por sala.

## Regra de pontuação (D4 — estilo "Preço Certo", SUBSTITUI 100/80/60/20)
Por rodada existe **um único vencedor**:
- Considera-se apenas palpites com `guess <= correct_answer` (não ultrapassou).
- Entre esses, vence o de **maior** `guess` (mais próximo sem ultrapassar).
- Vencedor ganha **1 ponto fixo**; os demais ganham 0.
- Empate exato no guess vencedor → vence quem enviou primeiro (menor `submitted_at`).
- Se **todos** ultrapassaram (nenhum `guess <= correct_answer`) → **ninguém pontua**.

## Critério de aceite (verificável — Given-When-Then)

### Fluxo base
1. **GIVEN** um host na home **WHEN** clica "Criar sala" **THEN** recebe um código de
   6 chars (alfabeto `A-HJ-NP-Z2-9`, sem ambíguos) e entra no painel do host.
2. **GIVEN** uma sala criada **WHEN** dois jogadores entram com o código em abas
   distintas e informam nome **THEN** ambos aparecem na lista de participantes do host em tempo real.
3. **GIVEN** uma sala com jogadores **WHEN** o host envia pergunta + resposta correta
   **THEN** a pergunta aparece em tempo real para todos os jogadores e a rodada fica `open`.
4. **GIVEN** uma rodada `open` **WHEN** um jogador envia um palpite **THEN** o host vê
   o contador "X de Y enviaram" aumentar; enquanto `open`, nenhum jogador consegue ler
   os palpites dos outros.
5. **GIVEN** uma rodada `open` **WHEN** o jogador reenvia um palpite **THEN** o novo valor
   sobrescreve o anterior (1 palpite por jogador por rodada).
6. **GIVEN** uma rodada `open` com palpites **WHEN** o host encerra a rodada
   **THEN** a rodada fica `closed`, todos os palpites ficam visíveis e o ranking aparece para todos.
7. **GIVEN** uma rodada encerrada **WHEN** o host inicia nova rodada
   **THEN** o placar acumulado é mantido entre rodadas.
8. **GIVEN** um jogador que enviou palpite **WHEN** fecha e reabre a aba
   **THEN** sua identidade é mantida (cookie httpOnly) — ele continua o mesmo jogador.

### Pontuação D4 (regra nova + edge cases — OBRIGATÓRIOS)
9. **GIVEN** `correct_answer = 100` e palpites `{A:90, B:99, C:105}`
   **WHEN** o host encerra **THEN** B vence (99 é o maior `<= 100`) e ganha +1; A e C ganham 0.
10. **GIVEN** `correct_answer = 100` e palpites `{A:101, B:120, C:200}` (TODOS ultrapassam)
    **WHEN** o host encerra **THEN** ninguém pontua (nenhum score muda).
11. **GIVEN** `correct_answer = 100` e palpites `{A:95 (enviado 12:00:01), B:95 (enviado 12:00:05)}`
    (EMPATE EXATO no guess vencedor) **WHEN** o host encerra **THEN** A vence (menor `submitted_at`)
    e ganha +1; B ganha 0.
12. **GIVEN** `correct_answer = 100` e um único palpite `{A:100}` (acerto exato)
    **WHEN** o host encerra **THEN** A vence (100 `<= 100`) e ganha +1.

### Build / deploy
13. **GIVEN** o repositório **WHEN** roda `npm run build` **THEN** conclui sem warnings.
14. **GIVEN** o build pronto **WHEN** deploy na Vercel + Supabase produção
    **THEN** o fluxo completo funciona end-to-end.

## Métrica de sucesso
- Primária: ≥ 3 rodadas jogadas por sala criada (indica diversão/retenção da sessão).
- Counter metric: 0 reportes de "vi o palpite do outro antes de fechar" (anti-cheat estrutural funciona).

## Fora do escopo (MVP)
- Login/cadastro, histórico persistente entre sessões, ranking global, i18n (pt-BR fixo),
  resposta textual (apenas numérica), múltiplos hosts por sala, monetização.

## Riscos de produto
- Regra "sem ultrapassar" é contraintuitiva para quem espera "mais próximo" → mitigação:
  microcopy clara no ranking ("vence o mais próximo SEM passar").
- Nome livre do jogador → pode conter conteúdo ofensivo → mitigação: fora do escopo no MVP, anotar dívida.

## Dependências
- Sergio: schema + estratégia realtime (ADR-001 já existe). ADR formal de scoring opcional (regra simples).
- Nina: identidade por cookie httpOnly + RLS anti-cheat (ver TM-001).
- Helena: 3 telas (home, host, jogador) — Etapa de UI posterior.

## Próximo passo prático
👉 Nina fecha o TM-001 (cookie + RLS); depois Petra reconfirma o backlog com a regra D4 e o walking skeleton começa na Etapa 1.
