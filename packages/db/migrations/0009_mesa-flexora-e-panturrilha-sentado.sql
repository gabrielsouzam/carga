-- Migração de dados (sem mudança de schema): a "Mesa flexora sentada" passa a se chamar
-- "Cadeira flexora" (mesmo id, então o histórico continua), e entram no catálogo a "Mesa
-- flexora" (deitada) e a "Panturrilha sentado na máquina", como variações não padrão nos
-- itens de flexora e de panturrilha do ciclo atual. Mesma exceção da 0007.
-- Num banco vazio (antes do seed) não muda nada; o seed já sai do plano.ts novo.
-- O nome é único: a renomeação vem antes das inserções.
UPDATE exercicio SET nome = 'Cadeira flexora', nome_curto = 'Cadeira' WHERE nome = 'Mesa flexora sentada';
--> statement-breakpoint
INSERT INTO exercicio (nome, nome_curto, tipo_carga, por_lado, incremento)
SELECT 'Mesa flexora', 'Mesa', 'normal', 0, 5
WHERE EXISTS (SELECT 1 FROM exercicio WHERE nome = 'Cadeira flexora')
  AND NOT EXISTS (SELECT 1 FROM exercicio WHERE nome = 'Mesa flexora');
--> statement-breakpoint
INSERT INTO exercicio (nome, nome_curto, tipo_carga, por_lado, incremento)
SELECT 'Panturrilha sentado na máquina', 'Sentado', 'normal', 0, 5
WHERE EXISTS (SELECT 1 FROM exercicio WHERE nome = 'Panturrilha em pé na máquina')
  AND NOT EXISTS (SELECT 1 FROM exercicio WHERE nome = 'Panturrilha sentado na máquina');
--> statement-breakpoint
INSERT OR IGNORE INTO exercicio_musculo (exercicio_id, musculo, papel)
SELECT id, 'posterior', 'direto' FROM exercicio WHERE nome = 'Mesa flexora';
--> statement-breakpoint
INSERT OR IGNORE INTO exercicio_musculo (exercicio_id, musculo, papel)
SELECT id, 'panturrilha', 'direto' FROM exercicio WHERE nome = 'Panturrilha sentado na máquina';
--> statement-breakpoint
UPDATE item_treino
SET observacao = 'Na cadeira, tronco inclinado para a frente.'
WHERE observacao = 'Tronco inclinado para a frente.'
  AND treino_id IN (SELECT t.id FROM treino t JOIN ciclo c ON c.id = t.ciclo_id WHERE c.data_fim IS NULL)
  AND id IN (
    SELECT o.item_id FROM opcao_item o JOIN exercicio e ON e.id = o.exercicio_id WHERE e.nome = 'Cadeira flexora'
  );
--> statement-breakpoint
INSERT OR IGNORE INTO opcao_item (item_id, exercicio_id, padrao)
SELECT i.id, novo.id, 0
FROM opcao_item o
JOIN exercicio e ON e.id = o.exercicio_id
JOIN item_treino i ON i.id = o.item_id
JOIN treino t ON t.id = i.treino_id
JOIN ciclo c ON c.id = t.ciclo_id
JOIN exercicio novo ON novo.nome = 'Mesa flexora'
WHERE e.nome = 'Cadeira flexora' AND i.sessao_id IS NULL AND c.data_fim IS NULL;
--> statement-breakpoint
INSERT OR IGNORE INTO opcao_item (item_id, exercicio_id, padrao)
SELECT i.id, novo.id, 0
FROM opcao_item o
JOIN exercicio e ON e.id = o.exercicio_id
JOIN item_treino i ON i.id = o.item_id
JOIN treino t ON t.id = i.treino_id
JOIN ciclo c ON c.id = t.ciclo_id
JOIN exercicio novo ON novo.nome = 'Panturrilha sentado na máquina'
WHERE e.nome = 'Panturrilha em pé na máquina' AND i.sessao_id IS NULL AND c.data_fim IS NULL;
