# PB-002: Timer de rodada + feedback sonoro (incremento sobre PB-001)
Data: 2026-06-09
Status: rascunho — aguardando aprovação do Filipe
Autor: Olivia (product-manager)
Solicitante: Filipe
Brief base: PB-001 (jogo do palpite MVP — permanece válido; este adiciona 3 requisitos)

## Problema
No protótipo, a rodada fica aberta até o host lembrar de encerrar. Isso mata o
ritmo do jogo: jogadores ficam esperando, o host vira "relógio humano", e quem
demora pode ver a sala parada. Filipe quer **pressão de tempo** (como Kahoot) —
um cronômetro de 30s por rodada que termina sozinho — e **feedback sonoro** nos
toques, para o jogo ter "vida" e dar resposta imediata a cada ação. O som precisa
poder ser **mudo** (sala de aula, ambiente silencioso, acessibilidade).

## Quem usa
- **Jogador**: vê o tempo correndo, sente urgência, sabe que tem 30s para palpitar.
- **Host**: confia que a rodada fecha sozinha aos 0s; não precisa cronometrar.
- **NÃO muda**: regra de pontuação D4, identidade por cookie, anti-cheat D3.

## Decisões já TRAVADAS pelo Filipe (não estão em aberto)
- **D6**: aos 0s a rodada **fecha automaticamente** e revela o ranking.
- **D7**: cronômetro **sincronizado** — o **servidor é a fonte da hora**; todos
  veem o mesmo tempo restante, inclusive quem entra atrasado (vê o tempo já
  decorrido, não 30s zerados).

## Requisitos novos

### R1 — Timer de 30s sincronizado pelo servidor
A duração padrão é **30 segundos**, contada a partir da abertura da rodada,
com o servidor como fonte de verdade do prazo (ver ADR-002 para o mecanismo).

### R2 — Auto-close aos 0s + rejeição de palpite após o prazo
Quando o tempo chega a 0, a rodada fecha automaticamente (D6) e o ranking é
revelado. Palpites enviados **depois do prazo** são rejeitados pelo servidor
(anti-cheat: não basta a UI esconder o campo — o servidor recusa).

### R3 — Feedback sonoro com toggle de mudo
Sons curtos em ações-chave (clique de botão, envio de palpite, contagem final,
reveal do ranking). Um botão de **mudo** (🔊/🔇) liga/desliga o som; a preferência
**persiste** entre telas e recarregamentos. Mudo é também requisito de
acessibilidade (não impor áudio a quem não quer/pode).

## Critério de aceite (verificável — Given-When-Then)

### Timer sincronizado (R1 / D7)
1. **GIVEN** o host inicia uma rodada **WHEN** a rodada abre **THEN** o prazo de
   término fica definido no servidor (abertura + 30s) e é o mesmo para todos os clientes.
2. **GIVEN** uma rodada aberta há 10s **WHEN** um novo jogador entra na sala
   **THEN** ele vê **~20s restantes** (tempo derivado do servidor), não 30s reiniciados.
3. **GIVEN** dois jogadores na mesma rodada com relógios locais diferentes
   **WHEN** ambos olham o timer **THEN** veem o mesmo tempo restante (±1s),
   porque ambos derivam do `ends_at` do servidor, não do relógio local.

### Auto-close aos 0s (R2 / D6)
4. **GIVEN** uma rodada aberta **WHEN** o tempo restante chega a 0
   **THEN** a rodada fecha automaticamente (status `closed`) e o ranking é revelado a todos.
5. **GIVEN** o tempo já passou (now > prazo) **WHEN** o host ainda não fechou manualmente
   **THEN** qualquer cliente que detectar 0s dispara o fechamento; o **primeiro**
   fecha de fato, os demais são **no-op** (close-round idempotente) — sem erro, sem dupla apuração.
6. **GIVEN** o host quer encerrar antes dos 30s **WHEN** clica "Encerrar agora"
   **THEN** a rodada fecha imediatamente (o botão manual continua existindo).

### Rejeição de palpite após prazo (R2 — anti-cheat server-side)
7. **GIVEN** uma rodada cujo prazo já expirou (now > `ends_at`)
   **WHEN** um jogador tenta enviar um palpite **THEN** o servidor **rejeita**
   (erro de regra de negócio "Tempo esgotado") e o palpite não é gravado —
   mesmo que a UI dele ainda mostrasse o campo (relógio atrasado / latência).
8. **GIVEN** uma rodada dentro do prazo **WHEN** o jogador envia palpite a ~29s
   **THEN** o palpite é aceito normalmente (sobrescreve anterior se reenvio — regra PB-001 #5).

### Feedback sonoro + mudo (R3)
9. **GIVEN** o som ligado **WHEN** o jogador clica num botão de ação primária
   **THEN** toca um som curto de clique.
10. **GIVEN** o som ligado **WHEN** o jogador envia um palpite com sucesso
    **THEN** toca um som de confirmação (distinto do clique).
11. **GIVEN** o som ligado **WHEN** o ranking é revelado **THEN** toca um som de reveal.
12. **GIVEN** o jogador clica no botão de mudo **WHEN** ele dispara qualquer som depois
    **THEN** nenhum som toca; o ícone reflete o estado (🔇) e a preferência **persiste**
    ao recarregar a página e ao navegar entre telas.
13. **GIVEN** `prefers-reduced-motion`/sem interação prévia do usuário
    **THEN** nenhum som é forçado antes do primeiro gesto do usuário (política de autoplay do browser respeitada).

## Métrica de sucesso
- Primária: rodadas terminam por **auto-close** na maioria das vezes (host não precisa cronometrar) — proxy de que o timer "pega" o ritmo.
- Counter metric: 0 palpites gravados após o prazo (anti-cheat de tempo funciona); 0 reportes de "meu timer estava diferente do dele".

## Fora do escopo (deste incremento)
- Duração configurável pelo host (fixo em 30s no MVP; `duration_seconds` no schema permite evoluir depois).
- Pausar/retomar timer; tempo extra; "morte súbita".
- Trilha sonora/música de fundo — só efeitos pontuais.
- Realtime do auto-close entre abas → **só completo na Etapa 6** (ADR-002 descreve o comportamento 5 vs 6).

## Riscos de produto
- **Relógio do cliente errado** pode mostrar tempo ligeiramente diferente → mitigação: servidor é fonte (ADR-002); rejeição de palpite é server-side, não confia na UI.
- **Som irritante / autoplay bloqueado** → mitigação: mudo persistente + sons curtos e suaves + respeitar gesto do usuário (R3 #13).
- **Sem realtime na Etapa 5**, o auto-close de um jogador pode não refletir na hora na aba de outro → aceito: na Etapa 5 cada cliente fecha pelo próprio relógio; convergência total vem com realtime (Etapa 6).

## Dependências
- **Sergio**: ADR-002 (mecanismo de prazo autoritativo + auto-close sem job + idempotência). Migration 004 (coluna de prazo). **Bloqueante** para R1/R2.
- **Helena**: DS-001 (timer visual, onde tocam os sons, toggle mudo, urgência <5s, a11y).
- **Nina**: rejeição de palpite após prazo é anti-cheat — revisar na 5b (não há PII nova; TM-001 cobre identidade). TM curto opcional.

## Próximo passo prático
👉 Filipe aprova os critérios. Em paralelo já entregues para decisão: ADR-002 (timer) e DS-001 (telas+som). Implementação só na Etapa 5b após o "go".
