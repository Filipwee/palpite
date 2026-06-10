# PB-004: Ajustes de jogo — early close, sem dica/unidade, host joga (brief curto)
Data: 2026-06-09 | Autor: Olivia (product-manager) | Solicitante: Filipe

Incremento sobre PB-001/PB-002/PB-003, após o Filipe testar o realtime (que
funcionou). Três mudanças de produto decididas pelo Filipe.

**Problema:** (1) esperar o timer mesmo quando todos já palpitaram trava o ritmo
do jogo; (2) a "dica" e a unidade entregavam informação estratégica/escala que
tira a graça e cria ambiguidade; (3) quem cria a sala ficava de fora do jogo e
ainda via a resposta antes — o host quer jogar junto, em pé de igualdade.

**Critério de aceite (verificável):**

1. **M1 — Encerramento antecipado**
   GIVEN uma rodada aberta com N jogadores na sala
   WHEN o N-ésimo (último) jogador envia o palpite
   THEN a rodada fecha imediatamente (antes do timer), de forma autoritativa no
   servidor, e o ranking aparece para todos via realtime.
   (Edge: jogador que entra depois aumenta N; host sozinho que palpita fecha na hora.)

2. **M2 — Sem dica nem unidade para o jogador**
   GIVEN a tela do jogador (ou do host jogando) numa rodada aberta
   WHEN ele vê a pergunta e o formulário de palpite
   THEN não há texto de dica estratégica ("vence o mais próximo sem passar") nem
   unidade exibida; o enunciado é autossuficiente (a escala está na frase).

3. **M3 — Host também joga e não vê a resposta antes**
   GIVEN o Filipe na home
   WHEN clica "Criar sala"
   THEN informa o nome com que vai jogar; a sala nasce com ele como jogador.
   E GIVEN uma rodada aberta
   WHEN o host olha a tela
   THEN vê a MESMA experiência do jogador (pergunta + timer + palpitar) MAIS os
   controles (Iniciar / Nova rodada / Encerrar agora), SEM ver a resposta — que
   só aparece no reveda ('closed') para todos. O contador "X de Y" conta o host.

**Fora do escopo:** lista final de perguntas (o Filipe fornece depois; o seed
da migration 007 é PROVISÓRIO); i18n; alterar a regra de pontuação D4.

👉 Próximo: implementado por Lucas/Renata; Sergio registra a extração em ADR-005;
Filipe aplica a migration 007.
