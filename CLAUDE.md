# Carga

App pessoal para registrar treinos de musculação na academia e decidir quando aumentar a carga. Roda como PWA no celular, aberto pela tela inicial. Hoje tem um usuário só (Gabriel); a namorada dele pode entrar no futuro, por isso o modelo já tem `usuario_id`.

Toda a interface é em português do Brasil, com vírgula decimal e quilos (62,5 kg). Os nomes no código de domínio e no banco também são em português, para bater com o vocabulário do plano de treino.

Protótipo de referência (Claude Design): https://claude.ai/artifact/5ahLFfHmRTLhuaMhFAZfBe

## Estrutura

```
apps/app/          React + Vite (frontend) e Hono (API) num único Worker da Cloudflare
  src/react-app/   telas
  src/worker/      API em /api/*
  wrangler.json    Worker, assets e binding do D1
packages/domain/   regras de negócio em TypeScript puro, sem Cloudflare nem React, com testes
packages/db/       schema Drizzle, migrações do D1 e o plano inicial (src/plano.ts)
```

Os pacotes internos exportam o TypeScript direto do código-fonte (`exports` apontando para `src/index.ts`) e não têm etapa de build. Quem compila é o Vite do app.

Frontend e API ficam no mesmo Worker de propósito: um deploy, um domínio e uma regra do Cloudflare Access. Não separe em dois apps.

## Comandos

Rode da raiz, com pnpm.

- `pnpm dev` sobe o app com Vite e o runtime do Worker.
- `pnpm test` roda os testes (`packages/domain`, `packages/db` e `apps/app`).
- `pnpm typecheck` checa os tipos dos três pacotes.
- `pnpm build` gera o build do app.
- `pnpm --filter @carga/db generate` gera uma migração nova a partir do schema.
- `pnpm --filter @carga/app db:migrate:local` aplica as migrações no D1 local.
- `SEED_EMAIL=... SEED_NOME=... SEED_DATA_INICIO=YYYY-MM-DD pnpm --filter @carga/db seed:gerar` gera `packages/db/seed/seed.sql` a partir de `plano.ts` (fora do git, contém e-mail).
- `pnpm --filter @carga/app db:seed:local` (ou `db:seed:remote`) aplica o seed. Ele recria o plano e se recusa a rodar se houver sessões registradas.
- `pnpm --filter @carga/app cf-typegen` regenera `worker-configuration.d.ts` (o tipo `Env`). Rode depois de mudar o `wrangler.json`.

Antes de dar uma tarefa por concluída, rode `pnpm typecheck` e `pnpm test`.

## Stack e versões

pnpm 10, Turborepo 2, TypeScript 5.9, React 19, Vite 7, `@cloudflare/vite-plugin` 1.x, Wrangler 4, Hono 4, jose 6, Drizzle ORM 0.45, Vitest 4. A base são as versões do template oficial `vite-react-template` da Cloudflare. Já existem majors mais novos (Vite 8, Hono 5, plugin da Cloudflare 2, TypeScript 7), mas o plugin 2 troca o `wrangler.json` por outro formato de configuração. Não atualize majors sem pedir.

## Regras de domínio

Ficam em `packages/domain` e têm teste. Qualquer mudança de regra começa por um teste nesse pacote.

O plano tem 4 treinos por semana: Inferior A (segunda), Superior A (terça), Superior B (sexta) e Inferior B (sábado). Quarta tem corrida, quinta tem futebol e domingo é descanso. Esses dois não entram no MVP.

Cada item do plano tem séries, faixa de repetições, RIR alvo (repetições em reserva) e descanso. Um item pode aceitar variações (agachamento livre ou hack). A progressão é sempre calculada por exercício, ou seja, por variação: o histórico do hack não se mistura com o do agachamento livre. Um exercício que aparece em dois treinos (a cadeira flexora, na segunda e no sábado) tem um histórico só.

Troca por um exercício do mesmo grupo (`alternativas.ts`, `alternativasDoItem`): além das variações, o item aceita qualquer exercício do catálogo (a tabela `exercicio` inteira) com pelo menos um músculo direto em comum com os diretos das opções do item, como a rosca inclinada no lugar da rosca Scott. Ela se comporta como mais uma variação: tem o histórico e a sugestão dela, a sessão não mistura variações no item e o volume conta pelo exercício registrado. Não há cadastro de exercício pela interface; um exercício que sai do plano fica no catálogo por `catalogoExtra`, em `plano.ts`.

Exercício extra (`extras.ts`): com a sessão aberta, dá para acrescentar um exercício do catálogo que vale só naquela sessão, sem mudar o plano.

- A meta é automática (`metaDoExtra`): a do item do ciclo que tem o exercício; sem ele, a de um item com músculo direto em comum; nos dois casos, com preferência pelo treino da sessão. Sem nenhum, 3 × 10 a 15, RIR 1 a 2, 90 s.
- Uma sessão não tem o mesmo exercício em dois itens por causa de um extra: `extrasDisponiveis` tira os exercícios em uso (os registrados em cada item ou, sem séries, a opção padrão), e o `PUT` de série recusa em outro item um exercício que já é extra.
- O extra não tem alternativas (para trocar, remova e adicione outro) e só sai enquanto não tem séries.
- Conta em `faltam`, no volume feito, no histórico, na sugestão e na "última sessão", como qualquer item. Não entra no volume planejado nem na contagem de exercícios do treino.

Semana do ciclo: conta a partir da `data_inicio` do ciclo. Nas semanas 1 e 2 o RIR alvo de todos os itens é 2 a 3 (fase de adaptação).

"Hoje" é sempre a data no fuso do usuário: use `dataLocal(new Date())` e, para achar o treino do dia, `diaDaSemana`. Não use `getDay()` nem a data UTC do Worker.

Uma sessão está em andamento enquanto `finalizada_em` for nula. A última sessão de um exercício, usada na sugestão, no pré-preenchimento e no histórico, considera só sessões finalizadas, e fora de semana de deload (ver Deload).

Dupla progressão, implementada em `sugerirCarga`. A sugestão de mudar a carga aparece quando a última sessão daquele exercício teve todas as séries planejadas (nos dois lados, se for por lado), todas com a mesma carga, todas no topo da faixa de repetições e nenhuma com RIR abaixo do mínimo do alvo. RIR acima do máximo não bloqueia. A nova carga é a atual mais o incremento do exercício.

A sugestão é avaliada com a meta do item em que a última sessão foi feita (o `serie.item_id` dela), não com a do treino aberto agora: séries planejadas, faixa de reps e RIR vêm desse item. Exemplo: a cadeira flexora tem 2 séries no Inferior A e 3 no Inferior B. Se a última sessão foi na segunda, com 2 de 2 séries no topo, o sábado também sugere subir; se foi no sábado com 2 de 3, a segunda não sugere, porque a sessão ficou incompleta pela meta do B. O item pode ser de um ciclo anterior e é buscado por id. A meta mostrada na tela continua a do item atual. A escolha do item fica em `montarTreino`; a assinatura de `sugerirCarga` não muda.

A sugestão é avaliada com o RIR alvo da semana em que a última sessão foi feita, não da semana de hoje. O parâmetro `semana` de `sugerirCarga` é `semanaDoCiclo` na data dessa sessão, com a `data_inicio` do ciclo a que ela pertence (pode ser um ciclo anterior ao atual).

Tipos de carga:

- `normal`, em que progredir é subir a carga.
- `assistida`, como a barra fixa no graviton. A carga é a assistência e progredir é diminuir.
- `corporal`, como a elevação de pernas. A carga é o peso extra, começa em 0 e aparece como "corpo" quando for 0.

Exercícios por lado (búlgaro, elevação lateral no cabo) registram cada série duas vezes, uma com `lado = 'E'` e outra com `lado = 'D'`.

A carga que representa uma sessão no histórico é a menor carga entre as séries; na carga assistida é a maior assistência (`cargaDaSessao`).

No histórico, `subiu` é `houveProgressao` da sessão contra a sessão finalizada anterior do mesmo exercício, ou seja, da mesma variação: o hack só compara com o hack. Na assistida, subir é diminuir a assistência. A sessão aberta aparece no topo, marcada como em andamento, sem `subiu`, e nunca serve de anterior.

Atividades: corrida e futebol (`atividades.ts`) são registradas depois, com tipo, data editável, duração em minutos (inteiro de 1 a 600), distância (só na corrida e opcional, maior que 0 e até 100 km), esforço percebido (inteiro de 0 a 10, opcional) e observação. A data não pode estar no futuro em relação a hoje no fuso do usuário (`validarAtividade` recebe "hoje"). O ritmo é `ritmoSegPorKm`, em segundos por km, e só existe com distância. O dia planejado vem de `atividadePlanejada`: quarta é corrida, quinta é futebol, domingo é descanso e os outros dias são de musculação (`null`). Atividades não têm séries e não entram em progressão, sugestão, "última sessão", histórico de exercício nem `feitosNaSemana`.

Volume semanal por músculo (`volume.ts`, `musculos.ts`): cada exercício tem músculos diretos e indiretos (`exercicio_musculo`, a partir de `plano.ts`), e as variações de um item têm o mesmo mapeamento. `volumePorMusculo` devolve, para cada músculo de `MUSCULOS` e nessa ordem, as séries diretas, as indiretas e o total, em que a direta vale 1 e a indireta 0,5. Ela conta vagas (sessão, item e número): nos exercícios por lado, esquerda e direita da mesma série contam 1, e um lado só também conta 1. Corrigir a mesma vaga não duplica. O feito usa o exercício registrado (a variação), de todas as sessões da semana, abertas ou finalizadas. O planejado usa a mesma função com `vagasPlanejadas`, a partir dos itens do ciclo atual com as séries do item (sem dobrar os por lado) e a opção padrão. O volume não interfere em progressão, sugestão nem "última sessão", e a tela não tem metas próprias nem avisos de "abaixo do planejado".

Marca da faixa da semana (`marcaDia`, em `estado-atividade.ts`): um dia fica feito quando o que o plano previa para ele foi feito, ou seja, nos dias de treino o treino planejado para aquele dia da semana finalizado naquela data, corrida na quarta e futebol na quinta (`atividadePlanejada`). O domingo nunca fica feito. O que foi registrado fora do previsto (outro treino num dia de treino, como o Superior B no sábado, atividade num dia de treino, musculação na quarta, quinta ou domingo, corrida na quinta) aparece como um ponto discreto, sem a marca.

Deload (`deload.ts`): "a cada 6 a 8 semanas, ou se as cargas caírem por 2 semanas seguidas, faça uma semana com metade das séries". O usuário marca a semana (tabela `deload`, pela segunda-feira). Uma sessão está em deload quando `segundaDaSemana(sessao.data)` está marcada (`emSemanaDeload`); isso não fica gravado na sessão.

- Marcar e desmarcar: só a semana atual ou a próxima, sempre pela segunda-feira (`semanaDeloadPermitida`). Desmarcar a semana atual vale mesmo com sessões: elas voltam a ser normais.
- Aviso por tempo (`avisoPorTempo`): o início da contagem é o mais recente entre a segunda da `data_inicio` do ciclo atual e a semana seguinte ao último deload (`inicioContagem`; o ciclo entra para um deload antigo não fazer um ciclo novo nascer com aviso). Conta as semanas completas (antes da semana atual) desde ali com pelo menos uma sessão finalizada: a partir de 6, "Considere uma semana de deload"; de 8, "Hora do deload". Semana sem treino não conta.
- Aviso por queda (`avisoPorQueda`): por exercício (por variação), compara a `cargaDaSessao` da última sessão finalizada da semana com a da semana anterior; cair é descer, e na assistida é a assistência subir. A semana tem queda com pelo menos 3 exercícios comparáveis (feitos nas duas) e pelo menos metade deles caindo. O aviso pede queda na semana passada e na retrasada (`semanasDaQueda`); a anterior de cada uma é a semana anterior que não é deload. As duas avaliadas não podem ser deload nem anteriores ao último deload, senão as quedas de antes dele acenderiam o aviso logo depois. Semana sem treino quebra a sequência; a atual nunca entra.
- `avisoDeload` junta os dois: "Hora do deload" vem antes da queda, que vem antes de "Considere". Não há aviso na semana de deload nem com a próxima já marcada.
- Meta na semana de deload (`metaDaSemana`, `seriesNoDeload`): metade das séries, arredondando para cima (3 → 2, 2 → 1, 1 → 1), nos dois lados se for por lado. Reps e RIR não mudam. `faltam` (pela semana da data da sessão) e o volume planejado da semana usam a meta reduzida. O `PUT` de série continua aceitando o número até as séries cheias do item.
- Sessões de deload não contam como "última sessão" (sugestão, pré-preenchimento e "Última:"), escolhida em `escolherUltimasSessoes`. Motivo: com metade das séries, uma sessão de deload nunca completa a meta normal e travaria a sugestão na semana seguinte; a sugestão olha a última sessão fora do deload. Se o exercício só foi feito em deload, essa sessão pré-preenche, mas não gera sugestão.
- Durante a semana de deload não aparece sugestão de carga.
- No histórico, sessão de deload nunca serve de anterior, não tem `subiu` nem `cargaAnterior` e leva o selo "Deload".

Dobras e circunferências (`medidas.ts`): "refaça as dobras e as circunferências a cada 4 a 6 semanas, com o mesmo avaliador e no mesmo horário". As medidas são feitas por um avaliador e lançadas depois. O app guarda os valores e mostra a evolução, sem calcular percentual de gordura.

- Catálogo fixo `PONTOS`, nesta ordem, que também é a da tela. As dobras, em mm, são `peitoral`, `axilar_media`, `triceps`, `subescapular`, `abdominal`, `suprailiaca`, `coxa`, `biceps` e `panturrilha`. As circunferências, em cm, são `torax`, `cintura`, `abdomen`, `quadril`, `braco_d`, `braco_e`, `coxa_d`, `coxa_e`, `panturrilha_d` e `panturrilha_e`. `CATALOGO_PONTOS` dá o nome, o tipo (`dobra` ou `circunferencia`) e a unidade.
- `validarAvaliacao` recebe "hoje". A data deve ser válida e não futura. Dobra vai de 1 a 80 mm, circunferência de 10 a 200 cm e peso de 30 a 250 kg, todos com no máximo uma casa decimal. Todo ponto deve ser do catálogo, sem repetir, e a avaliação precisa de pelo menos uma medida ou do peso.
- A comparação é sempre com a avaliação anterior por data (`anteriorPorData`), não pela ordem de criação. A soma das dobras (`compararAvaliacoes`) usa só as dobras medidas nas duas: o avaliador pode medir 3 pontos numa vez e 7 na outra, e somar tudo daria uma queda ou subida falsa. Ela devolve a soma atual, a anterior e quantos pontos entraram, ou `null` sem ponto em comum. As diferenças são atual menos anterior, por ponto medido nas duas, e do peso quando as duas o têm.
- Gráfico da soma das dobras (`somaDobrasEmTodas`): usa só as dobras medidas em todas as avaliações exibidas, pelo mesmo motivo da comparação. Devolve os pontos e a soma por data, em ordem de data, ou `null` com menos de 2 avaliações ou sem dobra comum a todas (aí a opção "Soma das dobras" não aparece no gráfico). A tela diz quantas e quais dobras entraram.
- Lembrete (`lembreteMedidas`): com pelo menos uma avaliação, a partir de 6 semanas (42 dias) desde a última aparece "Hora de refazer as medidas". Sem nenhuma avaliação, não há lembrete.
- Nada disso interfere em progressão, sugestão, volume ou deload.

O usuário pode finalizar um treino com séries faltando. Nesse caso a tela avisa antes, e a sessão incompleta não gera sugestão de aumento. As séries planejadas de um item contam os dois lados nos exercícios por lado (`seriesPlanejadas`, `seriesQueFaltam`).

## Banco (D1 + Drizzle)

Schema em `packages/db/src/schema.ts`. As tabelas `ciclo`, `treino`, `item_treino`, `exercicio`, `exercicio_musculo` e `opcao_item` guardam o plano, o que deveria ser feito. As tabelas `sessao` e `serie` guardam o registro, o que foi feito. A tabela `atividade` guarda a corrida e o futebol (`tipo`, `data`, `duracao_min`, `distancia_km` nula no futebol, `esforco` e `observacao`), com índice em (`usuario_id`, `data`). Ela só referencia `usuario`, e a validação fica no domain, sem CHECK no banco. O seed não apaga nem cria atividades, e a guarda dele continua olhando só para `sessao`, porque recriar o plano não afeta as atividades.

A tabela `exercicio_musculo` (`exercicio_id`, `musculo`, `papel` `direto` ou `indireto`, chave primária `exercicio_id` e `musculo`) diz os músculos de cada exercício para o volume semanal. O enum `musculo` do schema é igual a `MUSCULOS` do domain (um teste confere). Ela vem do seed, que a apaga antes de `exercicio` e a insere a partir de `plano.ts`.

`exercicio.nome_curto` é o nome dos chips de variação ("Livre", "Hack"), definido em `plano.ts`. Pode ser nulo: a API devolve o nome inteiro no lugar.

Quando o plano mudar (troca de exercícios a cada 8 a 12 semanas), crie um ciclo novo em vez de editar o antigo, para o histórico continuar apontando para os itens que existiam na época. Exceção: a troca pontual de um item no meio do ciclo, com sessões já gravadas, foi feita por migração de dados (`0007_superior-a-peck-deck.sql`: o peck deck no lugar do supino inclinado com halteres no Superior A, com a meta 2 × 10–15, RIR 0–1, 90 s). Uma migração assim acha as linhas pelo nome, não muda nada num banco vazio e vem junto com a mudança no `plano.ts`. A `0009_mesa-flexora-e-panturrilha-sentado.sql` segue a mesma exceção: renomeou a "Mesa flexora sentada" para "Cadeira flexora" (mesmo id e histórico) e acrescentou a "Mesa flexora" (deitada) e a "Panturrilha sentado na máquina" como variações no Inferior A e no B.

`item_treino.sessao_id` é nula nos itens do plano e preenchida nos extras, que também têm uma `opcao_item` padrão. Toda consulta de itens do plano deve filtrar `sessao_id is null`; `itensDoTreino` e `opcoesDoTreino` recebem a sessão cujos extras entram junto.

Datas são texto `YYYY-MM-DD` no fuso do usuário (America/Fortaleza). Os instantes `criado_em` e `finalizada_em` são texto em UTC, no formato de `CURRENT_TIMESTAMP`. A sugestão de carga não é salva: é calculada ao abrir o treino.

`finalizada_em` só diz se a sessão terminou. Tudo que é "feito em", "feito hoje" ou "feito na semana" (`finalizadasHoje`, `feitosNaSemana`, `ultimaData`) usa `sessao.data`, a data local, nunca a data de `finalizada_em`: ela está em UTC e vira o dia às 21h em Fortaleza.

A tabela `deload` (`id`, `usuario_id`, `semana_inicio` texto `YYYY-MM-DD` sempre segunda-feira, `criado_em`) guarda as semanas de deload, com índice único `deload_usuario_semana_unq` em (`usuario_id`, `semana_inicio`). Só referencia `usuario`; a regra da segunda-feira e das semanas permitidas fica no domain. O seed não mexe nela.

As tabelas `avaliacao` e `medida` guardam as dobras e as circunferências. `avaliacao` tem `id`, `usuario_id`, `data` (texto `YYYY-MM-DD`, data local), `peso_kg` e `observacao` (os dois nulos) e `criado_em`, com índice único `avaliacao_usuario_data_unq` em (`usuario_id`, `data`): uma avaliação por dia. `medida` tem `avaliacao_id`, `ponto` (enum `CODIGOS_PONTO`, igual a `PONTOS` do domain, conferido por um teste) e `valor`, com chave primária (`avaliacao_id`, `ponto`). O tipo e a unidade de cada ponto vêm do catálogo do domain, não do banco.

- Consultas de medida sempre passam pela avaliação do usuário (join ou subconsulta com `avaliacao.usuario_id`).
- Criar, substituir e apagar são um `db.batch` cada, atômico. Na criação, as medidas acham o id novo pela subconsulta de usuário e data, escrita à mão e qualificada. Apagar a avaliação apaga as medidas no mesmo batch.
- O seed não mexe nelas.

Num `select`, o Drizzle escreve as colunas sem o nome da tabela (`"id"`, não `"treino"."id"`). Numa subconsulta correlacionada isso aponta para a tabela de dentro, então nela os nomes vão escritos à mão e qualificados (veja `repositorio.ts`).

Garantias por índice único: no máximo uma sessão aberta por usuário (`sessao_aberta_unq`), uma série por sessão, item, número e lado, inclusive com lado nulo (`serie_unq`), no máximo uma opção padrão por item (`opcao_item_padrao_unq`), uma marca de deload por usuário e semana (`deload_usuario_semana_unq`) e uma avaliação por usuário e data (`avaliacao_usuario_data_unq`).

Em índice de expressão no schema, evite vírgula: o drizzle-kit 0.31 corta a expressão nela e gera SQL inválido. Por isso `serie_unq` usa `case when` em vez de `coalesce`.

Toda consulta de sessão, série, atividade, deload e avaliação filtra por `usuario_id`.

Fluxo de migração: altere o schema, rode `pnpm --filter @carga/db generate --name <descricao>` e depois `db:migrate:local`. O Wrangler lê as migrações de `packages/db/migrations` pelo `migrations_dir` do `wrangler.json`.

## API

Rotas em `apps/app/src/worker/index.ts`, todas encadeadas em `criarApp()` depois do `.use(autenticar())`. `criarApp({ auth, repositorio, agora })` recebe dependências para os testes (`rotas.test.ts`, com repositório falso). O `default` é `criarApp()`.

- `GET /api/hoje`: data local, semana do ciclo, adaptação, treino do dia (`null` na quarta, quinta e domingo), os 4 treinos com a última data, a sessão aberta (com `data`), `finalizadasHoje`, `feitosNaSemana` (`{ data, treinoId }` das sessões finalizadas, um por data e treino, só musculação) e `atividadesDaSemana`, todos da semana de segunda a domingo, e `deload` (`semanaAtual`, `proximaSemana`, `seriesNaSemana` e `aviso` `{ tipo, texto }` ou `null`, montado em `api/deloads.ts`) e `lembreteMedidas` (texto ou `null`). A faixa da semana usa `treinos`, `feitosNaSemana` e as atividades para a marca de feito e o ponto de extra (`marcaDia`).
- `GET /api/treinos/:id`: `deload` (a semana de hoje é de deload), itens em ordem com a meta (RIR alvo de hoje; séries reduzidas no deload), as opções com `nomeCurto` e as `alternativas` do mesmo grupo (no mesmo formato, `padrao` falso, montadas em `api/alternativas.ts`), a última sessão, `cargaDaSessao` e `sugerirCarga` (avaliada com a meta do item da última sessão, buscado com `itensPorId` quando é de outro treino ou ciclo; `null` na semana de deload), a sessão aberta se for deste treino (com `faltam` e `observacao`) e `finalizadaHoje` (`{ id, observacao }` da última sessão finalizada deste treino com a data de hoje, para o modo só leitura). Cada item tem `extra`; os extras são os da sessão aberta ou, sem ela, da finalizada hoje. `extrasDisponiveis` (`exercicioId`, `nome`, `musculo`) alimenta a folha "Adicionar exercício" e vem vazio sem sessão aberta.
- `POST /api/sessoes` `{ treinoId }`: 201 com a sessão nova; 200 se já houver uma aberta deste treino com a data de hoje; 409 `{ erro, sessaoAberta: { id, treinoId, treinoNome, data } }` se houver uma aberta de outro treino ou de outro dia (mesmo do mesmo treino). Nada é finalizado nem apagado automaticamente. Erro do `sessao_aberta_unq` também vira 409.
- `PUT /api/sessoes/:id/series`: grava ou corrige uma série com upsert pela chave do `serie_unq`. Aceita uma opção do item ou uma alternativa do mesmo grupo; outro exercício dá 400. 400 com mensagem em português para entrada inválida; 409 se o item já tem séries de outra variação nesta sessão (uma sessão não mistura variações no mesmo item; corrigir a própria vaga trocando a variação é permitido).
- `DELETE /api/sessoes/:id/series/:serieId`: só com a sessão aberta.
- `POST /api/sessoes/:id/finalizar`: grava `finalizada_em` e devolve `faltam` (com a meta reduzida se a sessão é de semana de deload). Não bloqueia: o aviso é da tela.
- `POST /api/sessoes/:id/extras` `{ exercicioId }`: 201 `{ itemId }`; 400 para entrada inválida, exercício fora do catálogo ou sessão finalizada; 409 se o exercício já está no treino. `DELETE /api/sessoes/:id/extras/:itemId`: 204; 400 com a sessão finalizada; 404 se não é um extra desta sessão; 409 se tem séries. Montagem em `api/extras.ts`.
- `PATCH /api/sessoes/:id` `{ observacao }`: grava a observação da sessão, aberta ou finalizada (é só uma anotação). O texto é aparado, vazio vira `null`, mais de 1000 caracteres é 400.
- `GET /api/historico?exercicios=10,11`: `{ entradas }`, uma por sessão e exercício, das sessões do usuário com séries desses exercícios, em qualquer treino e ciclo, da mais recente para a mais antiga (a aberta no topo). Cada uma tem `sessaoId`, `data`, `treinoNome`, `exercicioId`, `nome`, `nomeCurto`, `tipoCarga`, `observacao`, as séries por número e lado, `carga` (`cargaDaSessao`), `subiu`, `cargaAnterior`, `emAndamento` e `deload` (sessão de semana de deload: nunca é anterior e não tem `subiu`). De 1 a 10 ids inteiros positivos, senão 400; exercício que não existe ou nunca foi feito dá lista vazia. Montagem em `api/historico.ts`. Não há paginação no MVP: o app é pessoal e um ano de treino dá umas 100 sessões por exercício.
- `GET /api/volume?semana=YYYY-MM-DD`: a semana começa na segunda indicada; sem o parâmetro, é a semana de hoje. Devolve `{ inicio, fim, inicioSemanaAtual, deload, musculos }`, com um item por músculo na ordem de `MUSCULOS`, cada um com `musculo`, `nome`, `feito` e `planejado` (`diretas`, `indiretas`, `total`). O feito conta as séries das sessões do usuário com data na semana, abertas ou finalizadas, pela variação registrada. O planejado vem do ciclo atual, com as séries reduzidas se a semana é de deload. Data inválida, que não é segunda ou de semana futura dá 400; para trás não há limite. Leitura e montagem ficam em `api/volume.ts`.
- `GET /api/volume/historico?semanas=12`: `{ semanas }`, da mais antiga até a semana atual, cada uma com `inicio`, `fim`, `deload`, `emAndamento` (só a atual) e `musculos` como em `/volume`, mas com `planejado` `null` nas semanas cuja segunda-feira vem antes da segunda da `data_inicio` do ciclo atual. `semanas` vai de 1 a 26 (padrão 12); fora disso, 400. Sem ciclo, 409. Uma leitura de `seriesEntre` (que devolve a `data` da sessão) para todo o intervalo, agrupada por `segundaDaSemana`, e `montarVolume` uma vez por semana (`montarHistoricoVolume`, em `api/volume.ts`).
- `GET /api/atividades?de=YYYY-MM-DD&ate=YYYY-MM-DD`: `{ atividades }` do usuário no intervalo, da mais recente para a mais antiga, cada uma com `ritmoSegKm`. O padrão são os últimos 30 dias até hoje; com só `de`, vai até hoje; com só `ate`, volta 30 dias. Data inválida, `de` depois de `ate` ou mais de 366 dias dão 400. Não depende do ciclo.
- `POST /api/atividades`: 201 com a atividade. Sem `data`, usa hoje. 400 com mensagem em português.
- `PATCH /api/atividades/:id`: corrige qualquer campo, inclusive data e tipo. Valida o resultado completo (`mesclarPatch`), então trocar uma corrida com distância para futebol exige mandar `distanciaKm: null`.
- `DELETE /api/atividades/:id`: 204. A tela confirma antes.
- `POST /api/deloads` `{ semanaInicio }`: 201 `{ semanaInicio }`; 400 para data inválida, que não é segunda, semana passada ou além da próxima; 409 se a semana já está marcada (também pelo erro do índice único). `DELETE /api/deloads/:semanaInicio`: 204; 400 pela mesma validação; 404 se não está marcada. Não dependem do ciclo. Validação e montagem em `api/deloads.ts`.
- Atividade de outro usuário responde 404. Leitura, validação e montagem ficam em `api/atividades.ts`.
- `GET /api/avaliacoes`: `{ avaliacoes }` do usuário, da mais recente para a mais antiga por data. Cada uma tem `id`, `data`, `pesoKg`, `observacao`, as `medidas` na ordem do catálogo (com `nome`, `tipo`, `unidade` e `valor`), `somaDobras` (`{ soma, pontos }` de todas as dobras dela) e `comparacao` com a anterior por data (`somaDobras` só com as dobras em comum ou `null`, `diferencas` por ponto e `diferencaPeso`). Sem anterior, `comparacao` é `null`. Não depende do ciclo.
- `POST /api/avaliacoes` `{ data, pesoKg?, observacao?, medidas: [{ ponto, valor }] }`: 201 com a avaliação já comparada. 400 com mensagem em português; 409 se a data já tem avaliação (pelo erro do índice único). A observação segue a regra da sessão.
- `PUT /api/avaliacoes/:id`: substitui data, peso, observação e todas as medidas (campo que não vem é apagado). Mesmos 400 e 409; 404 para avaliação de outro usuário ou inexistente.
- `DELETE /api/avaliacoes/:id`: 204, ou 404. Leitura, validação e montagem ficam em `api/avaliacoes.ts`.

Regras das rotas:

- O ciclo atual é o do usuário com `data_fim` nula e a maior `data_inicio` que não esteja no futuro. Sem ele, as rotas respondem 409 pedindo o seed. Um treino fora do ciclo atual responde 404.
- Sessão de outro usuário responde 404, não 403: o repositório filtra por `usuario_id` e ela simplesmente não existe.
- A "última sessão" de um exercício é a última finalizada do usuário com séries daquele `exercicio_id`, em qualquer treino e ciclo, fora de semana de deload, ordenada por data, `criado_em` e id (`escolherUltimasSessoes`).
- As consultas ficam em `src/worker/repositorio.ts`. A montagem das respostas e a validação ficam em funções puras em `src/worker/api/`, testadas sem D1. Os tipos das respostas ficam em `src/worker/api/tipos.ts`, que não pode depender de `Env`.
- As telas Treino, Registro e Histórico ficam em `src/react-app/telas/`. O Registro e o Histórico vivem dentro da tela Treino, que guarda a resposta do `GET /api/treinos/:id`, a variação escolhida por item, os rascunhos e a observação em edição; o `App.tsx` alterna Hoje, Treino, Atividades (o gráfico do ritmo e a lista dos últimos 30 dias), Volume (o volume da semana por músculo, com setas para as semanas anteriores, e o gráfico das últimas 12 semanas), Medidas (a última avaliação com a soma das dobras e as diferenças, o gráfico e a lista por data), o formulário de avaliação (`FormAvaliacao`, que volta para Medidas) e o formulário de atividade (`FormAtividade`), que volta para a tela de onde foi aberto. Voltar do Histórico reabre o Registro do mesmo item sem perder nada. No Registro, o chip "Trocar" abre a folha das alternativas (`FolhaAlternativas`); a alternativa em uso vira um chip e entra no Histórico (`chipsVariacao`, `itemParaHistorico`). Pré-preenchimento: uma série sem registro mostra a série feita logo antes dela nesta sessão, do mesmo lado; sem nenhuma, a última sessão (ou a sugestão). Um valor digitado numa série seguinte é mantido. Os cálculos da tela (série ativa, pré-preenchimento, herança, textos, progresso, observação e filtro do histórico, o dia planejado, a marca da faixa, os resumos e o formulário das atividades, o intervalo, os textos, a barra e a navegação do volume, e a linha de deload da tela Hoje, o rótulo "Deload" e a anotação do volume, os textos, as diferenças e o formulário das medidas, e a escala e as séries dos gráficos) ficam em funções puras com teste: `estado-treino.ts`, `estado-registro.ts`, `estado-historico.ts`, `estado-atividade.ts`, `estado-volume.ts`, `estado-deload.ts`, `estado-medidas.ts` e `estado-grafico.ts`. Uma série só aparece confirmada depois que o servidor aceita o `PUT`.
- O frontend chama a API com `fetch` (`src/react-app/api.ts`) e os tipos de `api/tipos.ts`, não com `hono/client`. Importar o `AppType` no `tsconfig.app` arrastaria os tipos do runtime do Worker, que brigam com a lib DOM. O `AppType` continua exportado.

## Autenticação

O Worker fica atrás do Cloudflare Access (login por código no e-mail). O Access manda o JWT no cabeçalho `Cf-Access-Jwt-Assertion`. A API deve validar esse JWT com as chaves públicas do time no Access e usar o e-mail dele para achar o `usuario`. Não confie só no cabeçalho de e-mail sem validar o token. Em desenvolvimento local não existe Access, então o e-mail vem fixo de `DEV_EMAIL`, no `.dev.vars`.

O código fica em `apps/app/src/worker/auth/`: `config.ts` (funções puras), `token.ts` (validação com `jose`) e `middleware.ts`. O domínio do time e o AUD são `ACCESS_TEAM_DOMAIN` e `ACCESS_AUD`, em `vars` do `wrangler.json`.

- Só `/api/saude` é aberta. Em `src/worker/index.ts`, registre rotas novas depois do `.use(autenticar())`. Nelas, o usuário é `c.get("usuarioId")`.
- 401: token ausente, inválido ou sem e-mail, ou configuração do Access incompleta. 403: e-mail sem usuário, ou com mais de um.
- Se houver token, ele é sempre validado. Token inválido nunca cai no `DEV_EMAIL`.
- O `DEV_EMAIL` só vale quando a constante `__ATALHO_DEV__`, definida no `vite.config.ts`, é verdadeira. Ela é `command === "serve"`, então todo build a fixa em `false`. Não troque por variável de ambiente nem por `import.meta.env.DEV`, que depende de `NODE_ENV`. Por isso `pnpm --filter @carga/app preview` responde 401.
- E-mails são gravados em minúsculas pelo seed e comparados em minúsculas.

## Escopo

MVP, nesta ordem:

1. Plano pré-carregado a partir de `packages/db/src/plano.ts`, via seed.
2. Tela Hoje, com o treino do dia pelo dia da semana e a opção de escolher outro.
3. Tela Treino, com a lista de exercícios, a meta, a última vez e a sugestão de carga.
4. Tela Registro de série: carga, repetições, RIR e variação, pré-preenchidos com a última vez daquela variação, confirmados com um toque.
5. Histórico por exercício e por variação.
6. Observação da sessão.

Os itens 1 a 6 estão feitos: o MVP está completo.

Versão 2: registro de corrida e futebol (lançado depois, com data editável; feito), volume semanal por músculo (série direta vale 1, indireta 0,5; feito), avisos de deload (a cada 6 a 8 semanas ou carga caindo 2 semanas seguidas, com a semana de deload marcada pelo usuário; feito), dobras e circunferências (lançadas depois, com a soma das dobras só pelos pontos em comum; feito), gráficos (carga, volume, medidas e ritmo; feito). A Versão 2 está completa.

Fora do escopo: cronômetro de descanso, modo offline, cadastro de usuários pela interface, integração com Strava, nutrição, editor de planos.

## Interface

Siga o protótipo. Tema escuro, uma cor de destaque só, números com algarismos tabulares, áreas de toque de no mínimo 48 px e ações principais na metade de baixo da tela. Os tokens de cor estão em `apps/app/src/react-app/index.css`. Evite grade de cards, gradientes, sombras decorativas e frases motivacionais.

O app ocupa a tela toda (`viewport-fit=cover` com barra de status translúcida), então o topo de `.tela` desconta `env(safe-area-inset-top)`; sem isso o botão de voltar some atrás do relógio do iPhone. No Registro, `.registro-topo` fica fora da área que rola, para o voltar estar sempre visível.

Na tela Treino, com a sessão aberta, "Adicionar exercício" no fim da lista abre a `FolhaExtras`, com o catálogo por músculo; escolher adiciona e abre o Registro. O extra leva o rótulo "Extra", e "Remover do treino" fica no Registro dele.

Carregamento: use `<Esqueleto>` (`telas/Esqueleto.tsx`), blocos no formato do conteúdo que pulsam, em vez de texto "Carregando…". Ele só aparece depois de 150 ms, para não piscar em respostas rápidas, e não pulsa com `prefers-reduced-motion`.

A tela Medidas é aberta pelo link ao lado de Volume e Atividades, na tela Hoje. No topo fica a última avaliação, com "Soma de 7 dobras: 84 mm, −6 mm", e o peso e cada medida com a diferença para a anterior. Abaixo, a lista por data, em que tocar abre o formulário para editar. As diferenças são texto neutro com sinal (−, +, e zero sem sinal), sem verde nem vermelho. No formulário, a data é hoje por padrão, os campos ficam vazios e usam teclado decimal com vírgula, e apagar pede confirmação na própria tela. O lembrete aparece na tela Hoje numa linha discreta (como a do deload), que leva para Medidas.

Gráficos: SVG desenhado à mão em `telas/Grafico.tsx`, sem biblioteca. Largura total (`viewBox` 390×180), uma cor de destaque só, sem legenda colorida e sem animação. Tocar num ponto (ou usar as setas) mostra a data e o valor numa linha de texto abaixo; ao abrir, fica marcado o mais recente. Com 0 ou 1 ponto na linha aparece "Precisa de pelo menos 2 registros". O cálculo fica em `estado-grafico.ts` (`escalaGrafico`, `ticksY`, `graficoVisivel`, `formatarMinSeg`): eixo x por data, não por índice, com no máximo 4 rótulos `dd/mm` sem sobrepor; eixo y sem começar em zero, com folga e 3 a 5 ticks redondos (só as barras partem do zero); com todos os valores iguais, a linha fica no meio. Nenhum eixo é invertido.

- Carga, no Histórico, acima da lista (`graficoCarga` e `exercicioDoGrafico`, em `estado-historico.ts`): um ponto por sessão finalizada da variação escolhida, com a `cargaDaSessao`. Sessão de deload é um ponto vazado, fora da linha. No filtro "Todas" de um item com variações, pede para escolher uma. Assistida: "Assistência (kg), menor é melhor". Corporal: se nenhuma sessão teve peso extra, a menor repetição da sessão; senão, o peso extra.
- Volume, na tela Volume, abaixo da tabela (`graficoVolume`, `opcoesMusculo` e `volumeVisivel`, em `estado-volume.ts`): escolha do músculo, 12 semanas de `/volume/historico`, o feito em barras e o planejado num traço fino por semana (em degraus, sem traço onde é `null`). A semana de deload é uma barra vazada; a atual diz "em andamento" no texto.
- Medidas, na tela Medidas, acima da lista (`opcoesGraficoMedidas` e `graficoMedidas`, em `estado-medidas.ts`): peso, soma das dobras (`somaDobrasEmTodas`) ou um ponto com pelo menos 2 avaliações.
- Ritmo, na tela Atividades, acima da lista (`graficoRitmo`, em `estado-atividade.ts`): uma corrida com distância por ponto, com o eixo em `min:ss`, "menor é mais rápido". A tela pede 366 dias de atividades e a lista mostra só os últimos 30 (`ultimos30Dias`).

## Deploy

O app roda em https://carga.carga-app.workers.dev, num Worker com D1 remoto (`carga`), atrás do Cloudflare Access em todo o tráfego, com uma política que libera só o e-mail do usuário.

- `pnpm --filter @carga/app build` gera o build. O deploy usa o config gerado em `dist/`, então mudar o `wrangler.json` (inclusive `vars`) exige build antes do deploy.
- `pnpm --filter @carga/app run deploy` publica. Use `run`, porque sem ele o pnpm executa o próprio comando `deploy`.
- `pnpm --filter @carga/app db:migrate:remote` aplica as migrações no D1 remoto, e `wrangler d1 migrations list carga --remote` (em `apps/app`) lista as pendentes.
- Migração nova precisa de `db:migrate:remote` antes do deploy que a usa.
- O Access protege também o manifest e os ícones: o `<link rel="manifest">` tem `crossorigin="use-credentials"` para o navegador mandar o cookie.

## Pendências conhecidas

- Os incrementos em `plano.ts` são palpites e precisam ser conferidos na academia.
