# TM-002: Resposta como segredo de jogo (perguntas sorteadas) (TM curto)
Data: 2026-06-09 | Autor: Nina (security) | Brief: PB-003
ADR relacionado: ADR-003 | Atualiza: TM-001

## Superfície
Com o pivot PB-003 a resposta numérica vira segredo até o reveal. Colunas
sensíveis: `rounds.correct_answer` e `questions.answer`, expostas via PostgREST
(SELECT público de rounds/questions) e Realtime de `rounds`.

## STRIDE relevante
**Information disclosure** (jogador lê a resposta antes de palpitar). Os demais
vetores seguem como em TM-001 (sem mudança material; sorteio é server-side).

## Riscos
- **[Alto] Information disclosure — resposta lida antes de palpitar.** Jogador
  consulta `rounds.correct_answer`/`questions.answer` via REST/DevTools/Realtime
  e vence sempre. → **Mitigado** por GRANT de coluna (ADR-003): SELECT dessas
  colunas REVOGADO para anon/authenticated; só service_role lê. get-room-state
  expõe a resposta apenas quando `closed` (todos) ou para o host durante `open`.
- **[Baixo] Host vaza a resposta de propósito.** Aceito: o host é o apresentador
  e conhece a resposta por design (é quem conduz). Fora do modelo de ameaça.

## Mitigações exigidas (bloqueiam merge se ausentes)
- [x] `revoke select` de `rounds.correct_answer` e `questions.answer` p/ anon/authenticated (migration 005).
- [x] `grant select` reconcedendo as demais colunas (mantém pergunta/status/timer legíveis).
- [x] get-room-state nunca devolve `correctAnswer` ao jogador enquanto `open` (isHost=false).
- [x] Verificar no smoke E2E que Realtime de `rounds` segue funcionando sem a coluna answer.

## Dívida consciente aceita
- GRANT lista colunas explicitamente: nova coluna em `rounds` exige reconceder o
  SELECT — risco de "coluna some" se esquecerem. Revisar via checklist de review.
- Cookie ainda não-assinado (herdado de TM-001) — inalterado por este pivot.

## Dependências escaneadas
- Sem dependência nova nesta mudança (só SQL + actions/UI já existentes).

## Sinalizações para o time
- **Lucas**: service_role lê answer no sorteio; nunca devolver answer ao client open.
- **Renata**: resposta no painel é host-only (correctAnswer já vem null p/ jogador).
- **Otávio**: revisar que nenhuma query do client pede correct_answer/answer.
- **Sergio**: GRANT de coluna documentado em ADR-003; toda migration de rounds reconcede.

👉 Próximo: aplicar migration 005 (Filipe) e validar no smoke E2E que o jogador
não consegue ler a resposta via DevTools enquanto a rodada está aberta.
