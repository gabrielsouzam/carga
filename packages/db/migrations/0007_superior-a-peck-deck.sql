-- Migração de dados (sem mudança de schema): no Superior A do ciclo atual, o peck deck
-- substitui o supino inclinado com halteres, com a meta do item de peito do Superior B
-- (2 x 10-15, RIR 0-1, 90 s). Exceção à regra de criar um ciclo novo: já havia sessões
-- registradas, e as séries antigas continuam ligadas ao exercicio_id do supino.
-- Num banco vazio (antes do seed) não muda nada; o seed já sai do plano.ts novo.
-- A meta muda antes da opção, porque o item é achado pelo supino.
UPDATE item_treino
SET reps_min = 10, reps_max = 15, rir_min = 0, rir_max = 1,
    descanso_min_seg = 90, descanso_max_seg = 90,
    observacao = 'Abra até sentir o peito alongar.'
WHERE id IN (
  SELECT o.item_id
  FROM opcao_item o
  JOIN exercicio e ON e.id = o.exercicio_id
  JOIN item_treino i ON i.id = o.item_id
  JOIN treino t ON t.id = i.treino_id
  JOIN ciclo c ON c.id = t.ciclo_id
  WHERE e.nome = 'Supino inclinado com halteres' AND t.nome = 'Superior A' AND c.data_fim IS NULL
);
--> statement-breakpoint
UPDATE opcao_item
SET exercicio_id = (SELECT id FROM exercicio WHERE nome = 'Peck deck')
WHERE exercicio_id = (SELECT id FROM exercicio WHERE nome = 'Supino inclinado com halteres')
  AND EXISTS (SELECT 1 FROM exercicio WHERE nome = 'Peck deck')
  AND item_id IN (
    SELECT i.id
    FROM item_treino i
    JOIN treino t ON t.id = i.treino_id
    JOIN ciclo c ON c.id = t.ciclo_id
    WHERE t.nome = 'Superior A' AND c.data_fim IS NULL
  );
