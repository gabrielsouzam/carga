ALTER TABLE `item_treino` ADD `sessao_id` integer REFERENCES sessao(id);--> statement-breakpoint
CREATE INDEX `item_treino_sessao_idx` ON `item_treino` (`sessao_id`);