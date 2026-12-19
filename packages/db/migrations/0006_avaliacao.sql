CREATE TABLE `avaliacao` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`usuario_id` integer NOT NULL,
	`data` text NOT NULL,
	`peso_kg` real,
	`observacao` text,
	`criado_em` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuario`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `avaliacao_usuario_data_unq` ON `avaliacao` (`usuario_id`,`data`);--> statement-breakpoint
CREATE TABLE `medida` (
	`avaliacao_id` integer NOT NULL,
	`ponto` text NOT NULL,
	`valor` real NOT NULL,
	PRIMARY KEY(`avaliacao_id`, `ponto`),
	FOREIGN KEY (`avaliacao_id`) REFERENCES `avaliacao`(`id`) ON UPDATE no action ON DELETE no action
);
