-- Migration 007 — Reescrita do seed de perguntas (M2)
-- Autor: Lucas (SQL) | Decisão do Filipe (M2: sem dica nem unidade para o jogador)
--
-- NÃO APLICADA AUTOMATICAMENTE. Filipe aplica no SQL Editor do Supabase
-- (projeto jsctsvvtwylxbzzfrrin), como nas migrations 001-006.
--
-- ===========================================================================
-- POR QUE (M2): a unidade da pergunta deixou de ser exibida ao jogador
-- (removida de question-display / do snapshot quando unit é NULL). Sem a
-- unidade, enunciados como "Qual a população do Brasil?" ficariam ambíguos de
-- escala (203 vs 203.000.000). Solução: reescrever os enunciados para serem
-- AUTOSSUFICIENTES — a escala vive na própria frase e a resposta é o número
-- "puro" que o jogador digita (ex.: "Quantos milhões de habitantes tem o
-- Brasil?" -> 203; "Em que ano o homem pisou na Lua?" -> 1969).
--
-- A coluna `unit` permanece no schema (não dropamos), mas fica NULL aqui e é
-- ignorada na exibição. start-round usa formatQuestionSnapshot, que com unit
-- NULL retorna só o prompt — nenhuma unidade entre parênteses.
--
-- IDEMPOTÊNCIA: zera rounds.question_id e faz DELETE da tabela antes de
-- reinserir. Usa DELETE (não TRUNCATE) porque o Postgres bloqueia TRUNCATE
-- enquanto existir a FK rounds.question_id -> questions(id), mesmo sem linhas
-- referenciando. O snapshot question/answer já está gravado no próprio round,
-- então zerar question_id não perde histórico.
--
-- ⚠️ SEED PROVISÓRIO — SUBSTITUIR. Esta lista é provisória; o Filipe fornece a
--    lista final depois. Respostas numéricas estáveis (não mudam mês a mês).
-- ===========================================================================

-- Desvincula rounds existentes do banco de perguntas (preserva o snapshot do
-- round; só solta a FK para permitir o TRUNCATE). Seguro em seed.
update public.rounds set question_id = null where question_id is not null;

-- Limpa o banco atual antes de reinserir os enunciados autossuficientes.
-- DELETE (não TRUNCATE): o Postgres bloqueia TRUNCATE enquanto existir a FK
-- rounds.question_id -> questions(id), mesmo sem linhas referenciando. Como o
-- UPDATE acima já zerou as referências, o DELETE passa sem violar a FK.
delete from public.questions;

-- Enunciados AUTOSSUFICIENTES (M2): a escala está na frase; unit fica NULL.
insert into public.questions (prompt, answer, unit) values
  ('Quantos milhões de habitantes tem o Brasil aproximadamente?', 203, null),
  ('Quantos milhões de habitantes tem o Japão aproximadamente?', 124, null),
  ('Em que ano o homem pisou na Lua pela primeira vez?', 1969, null),
  ('Quantos ossos tem o corpo humano adulto?', 206, null),
  ('Em que ano foi proclamada a Independência do Brasil?', 1822, null),
  ('Quantos países fazem fronteira com o Brasil?', 10, null),
  ('Quantos elementos químicos há na tabela periódica?', 118, null),
  ('Quantos metros de altura tem o Monte Everest aproximadamente?', 8849, null),
  ('Quantos quilômetros de comprimento tem o Rio Amazonas aproximadamente?', 6400, null),
  ('Quantos jogadores de cada time estão em campo numa partida de futebol?', 11, null),
  ('Em que ano caiu o Muro de Berlim?', 1989, null)
on conflict do nothing;
-- ⚠️ FIM DO SEED PROVISÓRIO.
