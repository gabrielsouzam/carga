CREATE TABLE `atividade` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`usuario_id` integer NOT NULL,
	`tipo` text NOT NULL,
	`data` text NOT NULL,
	`duracao_min` integer NOT NULL,
	`distancia_km` real,
	`esforco` integer,
	`observacao` text,
	`criado_em` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuario`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `atividade_usuario_data_idx` ON `atividade` (`usuario_id`,`data`);