# PB-005: Número de rodadas escolhível + tela de campeão (brief curto)
Data: 2026-06-09 | Autor: Olivia (product-manager) | Solicitante: Filipe

**Problema:** hoje a partida não tem fim definido — o host inicia rodadas até o
banco de perguntas esgotar e o jogo morre com um aviso seco ("Acabaram as
perguntas"). O host quer controlar a DURAÇÃO da partida e quer um DESFECHO claro:
saber quem ganhou, com uma tela de comemoração.

**Quem usa:** host (escolhe a duração ao criar) + todos os jogadores (veem o fim
e o ranking final). Mesma persona casual do PB-001.

**Critério de aceite (GWT):**
1. **GIVEN** estou criando uma sala **WHEN** vejo o formulário **THEN** escolho o
   número de rodadas entre **3, 5 ou 10** (default 5). O servidor recusa qualquer
   outro valor.
2. **GIVEN** uma sala com alvo N rodadas **WHEN** a N-ésima rodada é apurada
   (fechada) **THEN** a sala vai para `finished` e **todos** (host e jogadores)
   veem a **tela de campeão** com o ranking final, sem ação manual.
3. **GIVEN** o banco de perguntas esgota ANTES de atingir N **WHEN** o host tenta
   iniciar a próxima rodada **THEN** o jogo encerra **graciosamente** na tela de
   campeão (não no aviso seco "acabaram as perguntas").
4. **GIVEN** o jogo terminou **THEN** a tela mostra: o(s) campeão(ões) em
   destaque ("🏆 Campeão: <nome> — X pontos"), o ranking final completo (1º…último),
   e um CTA (host: "Nova sala"; jogador: "Voltar à home"). Não há botão de "nova
   rodada".
5. **GIVEN** uma partida em andamento **WHEN** olho a tela (host ou jogador)
   **THEN** vejo o progresso **"Rodada N de M"**.

**Desempate do campeão (decisão de produto):** campeão é quem tem o **maior score**
acumulado. **Empate de score no topo → co-campeões** — todos os empatados recebem
o título e o troféu. Num jogo casual, empate é empate; não inventamos critério
artificial de desvio (ex.: quem pontuou primeiro) para o TÍTULO. A *ordem de
exibição* da lista usa, como desempate estável, a ordem de entrada (`joined_at`),
sem efeito sobre o título. Caso ninguém pontue (todos com 0), a tela diz "Ninguém
pontuou nesta partida" em vez de coroar um campeão de 0 ponto.

**Fora do escopo:** rejogar/reiniciar a mesma sala (CTA leva a criar sala nova);
opções de rodada fora de {3,5,10}; histórico de partidas; persistência do ranking
após sair.

👉 Próximo: Sergio (ADR-006 do gatilho de `finished`), Lucas (migration 008 +
actions/lib), Renata (seletor na Home + tela de campeão + progresso), Sofia
(testes das partes puras).
