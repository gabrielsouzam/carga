# Carga

App pessoal para registrar treinos de musculação. Contexto completo, regras e decisões estão no `CLAUDE.md`.

## Primeira vez

1. Use o Node 22 ou mais novo. Confira com `node -v`.
2. Se não tiver o pnpm, instale com `npm install -g pnpm@10`.
3. Na pasta do projeto, rode `pnpm install`.
4. Gere os tipos do Worker com `pnpm --filter @carga/app cf-typegen`.
5. Crie o banco local com `pnpm --filter @carga/app db:migrate:local`.
6. Carregue o plano inicial no banco local (veja "Plano inicial (seed)" abaixo).
7. Copie `apps/app/.dev.vars.example` para `apps/app/.dev.vars`. O `DEV_EMAIL` tem que ser o mesmo e-mail do seed local.
8. Confira se está tudo certo com `pnpm typecheck` e `pnpm test`.
9. Suba o app com `pnpm dev` e abra o endereço que aparecer no terminal. A tela deve mostrar "API: no ar".
10. Inicie o git com `git init`, depois `git add .` e `git commit -m "Estrutura inicial"`.

## Banco na Cloudflare (quando for publicar)

1. Faça login com `pnpm --filter @carga/app exec wrangler login`.
2. Crie o banco com `pnpm --filter @carga/app exec wrangler d1 create carga`.
3. Copie o `database_id` que o comando mostrar e cole no lugar de `PREENCHER_COM_O_ID_DO_wrangler_d1_create` em `apps/app/wrangler.json`.
4. Rode `pnpm --filter @carga/app cf-typegen` de novo.
5. Aplique as migrações com `pnpm --filter @carga/app db:migrate:remote`.
6. Gere o seed com o seu e-mail real (o mesmo do Cloudflare Access) e aplique com `pnpm --filter @carga/app db:seed:remote`.
7. Configure o login (veja "Login (Cloudflare Access)" abaixo).
8. Publique com `pnpm run deploy`.

## Login (Cloudflare Access)

A API só aceita requisições com um token válido do Access, e o e-mail do token precisa existir na tabela `usuario`. Só `/api/saude` é aberta.

1. No painel Zero Trust da Cloudflare, crie uma aplicação do Access para o domínio do app, com login por código no e-mail e uma política que libere só os seus e-mails.
2. Copie o AUD da aplicação (em Additional settings) para `ACCESS_AUD`, em `apps/app/wrangler.json`.
3. Coloque o domínio do time, como `seutime.cloudflareaccess.com`, em `ACCESS_TEAM_DOMAIN`, no mesmo arquivo.
4. Rode `pnpm --filter @carga/app cf-typegen`.

Esses dois valores não são segredos e podem ir para o git. Enquanto não forem preenchidos, a API publicada responde 401.

No `pnpm dev` não existe Access, e o usuário é o `DEV_EMAIL` do `.dev.vars`. Ele não tem efeito em nenhum build, nem no `pnpm --filter @carga/app preview`. Se a API responder 403, o `DEV_EMAIL` não é o mesmo e-mail do seed.

## Plano inicial (seed)

O seed transforma `packages/db/src/plano.ts` em `packages/db/seed/seed.sql`. Ele cria o usuário, um ciclo, os exercícios, os 4 treinos, os itens e as variações. O arquivo fica fora do git porque contém o e-mail.

1. Gere o arquivo:

   ```sh
   SEED_EMAIL=dev@local.test SEED_NOME=Gabriel SEED_DATA_INICIO=2026-12-14 pnpm --filter @carga/db seed:gerar
   ```

   `SEED_DATA_INICIO` é a data de início do ciclo, no formato `YYYY-MM-DD`. As três variáveis são obrigatórias. O e-mail é gravado em minúsculas.
2. Aplique no banco local com `pnpm --filter @carga/app db:seed:local`, ou no remoto com `pnpm --filter @carga/app db:seed:remote`.

Rodar de novo apaga e recria o plano sem duplicar nada. O usuário é mantido e só o nome dele é atualizado. Se já existir alguma sessão de treino registrada, o seed falha logo na primeira instrução (`NOT NULL constraint failed: usuario.email`) e não apaga nada.
