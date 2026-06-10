# PB-003: Perguntas sorteadas automaticamente (pivot) (brief curto)
Data: 2026-06-09 | Autor: Olivia (product-manager) | Solicitante: Filipe
Brief base: PB-001 (MVP) + PB-002 (timer/som) — permanecem válidos.

**Problema:** Hoje o host precisa inventar a pergunta E saber a resposta numérica
toda rodada — fricção alta, ritmo lento e risco de erro de digitação. Filipe quer
que o host só conduza: aperta "Iniciar rodada", a pergunta vem sorteada de um banco
embutido, e o host (apresentador) lê a pergunta e a resposta para a turma.

**Quem usa:**
- Host = apresentador: conduz sem digitar; vê pergunta e resposta durante a rodada.
- Jogador: vê só a pergunta; nunca a resposta antes do reveal.

## Critério de aceite (GWT — verificável)
1. **GIVEN** uma sala em lobby **WHEN** o host clica "Iniciar rodada" **THEN** o
   sistema sorteia uma pergunta do banco **ainda não usada nessa sala** e abre a
   rodada com timer de 30s — sem o host digitar nada.
2. **GIVEN** todas as perguntas do banco já foram usadas nessa sala **WHEN** o host
   clica "Iniciar rodada" **THEN** vê a mensagem "Acabaram as perguntas desta sala"
   e nenhuma rodada nova é criada.
3. **GIVEN** uma rodada aberta **WHEN** um jogador inspeciona a resposta via API/REST/
   DevTools (get-room-state, Realtime, PostgREST) **THEN** a resposta correta NÃO é
   retornada (anti-cheat — ADR-003/TM-002). Ela só aparece quando a rodada fecha.
4. **GIVEN** uma rodada aberta **WHEN** o host abre seu painel **THEN** ele (e só ele)
   vê a resposta correta junto da pergunta (é o apresentador).
5. **GIVEN** uma rodada fechada **WHEN** qualquer um vê o ranking **THEN** a resposta
   correta é revelada normalmente (inalterado).

**Fora do escopo:** edição/curadoria de perguntas pela UI; categorias/dificuldade;
embaralhar ordem com semente; conteúdo final do banco (Filipe fornece depois — seed
atual é PROVISÓRIO).

👉 Próximo: Sergio decide anti-cheat da resposta (ADR-003) → Nina valida (TM-002) →
Lucas (migration 005 + actions) → Renata (telas) → Sofia (testes da lógica pura).
