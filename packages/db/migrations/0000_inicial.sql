CREATE TABLE `ciclo` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`usuario_id` integer NOT NULL,
	`data_inicio` text NOT NULL,
	`data_fim` text,
	`observacao` text,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuario`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ciclo_usuario_idx` ON `ciclo` (`usuario_id`);--> statement-breakpoint
CREATE TABLE `exercicio` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`tipo_carga` text DEFAULT 'normal' NOT NULL,
	`por_lado` integer DEFAULT false NOT NULL,
	`incremento` real NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `exercicio_nome_unique` ON `exercicio` (`nome`);--> statement-breakpoint
CREATE TABLE `item_treino` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`treino_id` integer NOT NULL,
	`ordem` integer NOT NULL,
	`series` integer NOT NULL,
	`reps_min` integer NOT NULL,
	`reps_max` integer NOT NULL,
	`rir_min` integer NOT NULL,
	`rir_max` integer NOT NULL,
	`descanso_min_seg` integer NOT NULL,
	`descanso_max_seg` integer NOT NULL,
	`observacao` text,
	FOREIGN KEY (`treino_id`) REFERENCES `treino`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `item_treino_treino_idx` ON `item_treino` (`treino_id`);--> statement-breakpoint
CREATE TABLE `opcao_item` (
	`item_id` integer NOT NULL,
	`exercicio_id` integer NOT NULL,
	`padrao` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`item_id`, `exercicio_id`),
	FOREIGN KEY (`item_id`) REFERENCES `item_treino`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`exercicio_id`) REFERENCES `exercicio`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `serie` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`sessao_id` integer NOT NULL,
	`item_id` integer NOT NULL,
	`exercicio_id` integer NOT NULL,
	`numero` integer NOT NULL,
	`lado` text,
	`carga` real NOT NULL,
	`reps` integer NOT NULL,
	`rir` integer NOT NULL,
	FOREIGN KEY (`sessao_id`) REFERENCES `sessao`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`item_id`) REFERENCES `item_treino`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`exercicio_id`) REFERENCES `exercicio`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `serie_sessao_idx` ON `serie` (`sessao_id`);--> statement-breakpoint
CREATE INDEX `serie_exercicio_idx` ON `serie` (`exercicio_id`,`sessao_id`);--> statement-breakpoint
CREATE TABLE `sessao` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`usuario_id` integer NOT NULL,
	`treino_id` integer NOT NULL,
	`data` text NOT NULL,
	`observacao` text,
	`criado_em` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuario`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`treino_id`) REFERENCES `treino`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sessao_usuario_data_idx` ON `sessao` (`usuario_id`,`data`);--> statement-breakpoint
CREATE TABLE `treino` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`ciclo_id` integer NOT NULL,
	`nome` text NOT NULL,
	`dia_semana` integer NOT NULL,
	FOREIGN KEY (`ciclo_id`) REFERENCES `ciclo`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `usuario` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`nome` text NOT NULL,
	`criado_em` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `usuario_email_unique` ON `usuario` (`email`);