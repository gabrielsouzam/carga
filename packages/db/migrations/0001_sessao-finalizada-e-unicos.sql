ALTER TABLE `sessao` ADD `finalizada_em` text;--> statement-breakpoint
CREATE UNIQUE INDEX `sessao_aberta_unq` ON `sessao` (`usuario_id`) WHERE "sessao"."finalizada_em" is null;--> statement-breakpoint
CREATE UNIQUE INDEX `opcao_item_padrao_unq` ON `opcao_item` (`item_id`) WHERE "opcao_item"."padrao" = 1;--> statement-breakpoint
CREATE UNIQUE INDEX `serie_unq` ON `serie` (`sessao_id`,`item_id`,`numero`,(case when "lado" is null then '-' else "lado" end));