CREATE TABLE `exercicio_musculo` (
	`exercicio_id` integer NOT NULL,
	`musculo` text NOT NULL,
	`papel` text NOT NULL,
	PRIMARY KEY(`exercicio_id`, `musculo`),
	FOREIGN KEY (`exercicio_id`) REFERENCES `exercicio`(`id`) ON UPDATE no action ON DELETE no action
);
