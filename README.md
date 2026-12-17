# Carga

App pessoal para registrar treinos de musculação. Contexto completo, regras e decisões estão no `CLAUDE.md`.

## Primeira vez

1. Use o Node 22 ou mais novo. Confira com `node -v`.
2. Se não tiver o pnpm, instale com `npm install -g pnpm@10`.
3. Na pasta do projeto, rode `pnpm install`.
4. Gere os tipos do Worker com `pnpm --filter @carga/app cf-typegen`.
5. Crie o banco local com `pnpm --filter @carga/app db:migrate:local`.
6. Confira se está tudo certo com `pnpm typecheck` e `pnpm test`.
7. Suba o app com `pnpm dev` e abra o endereço que aparecer no terminal. A tela deve mostrar "API: no ar".
8. Inicie o git com `git init`, depois `git add .` e `git commit -m "Estrutura inicial"`.

## Banco na Cloudflare (quando for publicar)

1. Faça login com `pnpm --filter @carga/app exec wrangler login`.
2. Crie o banco com `pnpm --filter @carga/app exec wrangler d1 create carga`.
3. Copie o `database_id` que o comando mostrar e cole no lugar de `PREENCHER_COM_O_ID_DO_wrangler_d1_create` em `apps/app/wrangler.json`.
4. Rode `pnpm --filter @carga/app cf-typegen` de novo.
5. Aplique as migrações com `pnpm --filter @carga/app db:migrate:remote`.
6. Publique com `pnpm deploy`.
