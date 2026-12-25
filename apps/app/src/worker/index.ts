import { dataLocal, emSemanaDeload, lembreteMedidas, inicioContagem, inicioJanelaQueda, segundaDaSemana, somarDias } from "@carga/domain";
import { Hono } from "hono";
import { alternativasDosItens } from "./api/alternativas";
import { lerAtividadeNova, lerIntervalo, lerPatchAtividade, mesclarPatch, montarAtividade } from "./api/atividades";
import { ERRO_DATA_USADA, ehConflitoAvaliacao, lerAvaliacao, montarAvaliacoes } from "./api/avaliacoes";
import { ehConflitoDeload, fimSemanasCompletas, lerSemanaDeload, montarDeloadHoje } from "./api/deloads";
import { idsExtras, lerExtra, metaParaExtra, montarExtrasDisponiveis } from "./api/extras";
import { lerExercicios, montarHistorico } from "./api/historico";
import { montarHoje, montarTreino } from "./api/montar";
import { lerObservacao } from "./api/observacao";
import { inicioHistoricoVolume, lerSemana, lerSemanas, montarHistoricoVolume, montarVolume } from "./api/volume";
import { decidirAbertura, ehConflitoSessaoAberta, faltamNaSessao } from "./api/sessoes";
import type { LinhaSessaoAberta } from "./api/linhas";
import type {
  AtividadeResposta,
  AvaliacaoResposta,
  ConflitoSessao,
  RespostaAtividades,
  RespostaAvaliacoes,
  RespostaDeload,
  RespostaExtra,
  RespostaFinalizar,
  RespostaHistorico,
  RespostaHistoricoVolume,
  RespostaObservacao,
  RespostaSessao,
  RespostaVolume,
  SerieGravada,
} from "./api/tipos";
import { escolherUltimasSessoes } from "./api/ultima-sessao";
import { lerEntradaSerie, validarSerie } from "./api/validar-serie";
import { type Ambiente, autenticar } from "./auth/middleware";
import { criarRepositorio, type Repositorio } from "./repositorio";

type Dependencias = {
  /** Repassadas ao middleware de autenticação (os testes trocam a busca de usuários e o atalho de dev). */
  auth?: Parameters<typeof autenticar>[0];
  repositorio?: (d1: D1Database) => Repositorio;
  /** Relógio. "Hoje" é sempre dataLocal(agora()). */
  agora?: () => Date;
};

const SEM_CICLO = "Nenhum ciclo ativo. Rode o seed do plano (db:seed:local ou db:seed:remote).";

/** Id de rota: inteiro positivo, senão null (a rota responde 404). */
function lerId(valor: string): number | null {
  return /^[1-9]\d*$/.test(valor) ? Number(valor) : null;
}

function conflito(s: LinhaSessaoAberta): ConflitoSessao {
  return {
    erro: `Já existe uma sessão aberta de ${s.treinoNome}. Continue ou finalize essa antes.`,
    sessaoAberta: { id: s.id, treinoId: s.treinoId, treinoNome: s.treinoNome, data: s.data },
  };
}

/** A avaliação gravada, já comparada com a anterior por data (a data é única por usuário). */
function avaliacaoComparada(linhas: Parameters<typeof montarAvaliacoes>[0], data: string): AvaliacaoResposta {
  return montarAvaliacoes(linhas).find((a) => a.data === data)!;
}

export function criarApp({ auth, repositorio = criarRepositorio, agora = () => new Date() }: Dependencias = {}) {
  const hoje = () => dataLocal(agora());

  return (
    new Hono<Ambiente>()
      .basePath("/api")
      .get("/saude", (c) => c.json({ ok: true }))
      // A ordem importa: só /saude fica aberta. Rotas novas entram depois desta linha.
      .use(autenticar(auth))

      .get("/hoje", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const data = hoje();
        const ciclo = await repo.cicloAtual(u, data);
        if (!ciclo) return c.json({ erro: SEM_CICLO }, 409);
        const segunda = segundaDaSemana(data);
        const domingo = somarDias(segunda, 6);
        const [
          treinos,
          sessaoAberta,
          finalizadasNaSemana,
          atividadesDaSemana,
          listaDeloads,
          seriesDaSemana,
          ultimaAvaliacao,
        ] = await Promise.all([
          repo.treinosDoCiclo(u, ciclo.id),
          repo.sessaoAberta(u),
          repo.finalizadasEntre(u, segunda, domingo),
          repo.atividadesEntre(u, segunda, domingo),
          repo.deloads(u),
          repo.seriesEntre(u, segunda, domingo),
          repo.ultimaDataAvaliacao(u),
        ]);
        // Os avisos de deload olham só semanas completas: até o domingo passado.
        const deloads = new Set(listaDeloads);
        const fim = fimSemanasCompletas(data);
        const inicioQueda = inicioJanelaQueda(data, deloads);
        const [finalizadasContagem, seriesFinalizadas] = await Promise.all([
          repo.finalizadasEntre(u, inicioContagem(ciclo.dataInicio, deloads, data), fim),
          inicioQueda ? repo.seriesFinalizadasEntre(u, inicioQueda, fim) : Promise.resolve([]),
        ]);
        const deload = montarDeloadHoje({
          hoje: data,
          cicloInicio: ciclo.dataInicio,
          deloads,
          datasFinalizadas: finalizadasContagem.map((s) => s.data),
          seriesFinalizadas,
          seriesNaSemana: seriesDaSemana.length > 0,
        });
        return c.json(
          montarHoje({
            hoje: data,
            ciclo,
            treinos,
            sessaoAberta,
            finalizadasNaSemana,
            atividadesDaSemana,
            deload,
            lembreteMedidas: lembreteMedidas(ultimaAvaliacao, data),
          }),
          200,
        );
      })

      .get("/treinos/:id", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const treinoId = lerId(c.req.param("id"));
        const data = hoje();
        const ciclo = await repo.cicloAtual(u, data);
        if (!ciclo) return c.json({ erro: SEM_CICLO }, 409);
        const treino = treinoId === null ? null : await repo.treinoDoCiclo(treinoId, ciclo.id);
        if (!treino) return c.json({ erro: "Treino não encontrado." }, 404);

        const [sessaoAberta, finalizadaHoje, listaDeloads, catalogo] = await Promise.all([
          repo.sessaoAberta(u),
          repo.finalizadaDoTreinoNoDia(u, treino.id, data),
          repo.deloads(u),
          repo.catalogo(),
        ]);
        const deste = sessaoAberta?.treinoId === treino.id ? sessaoAberta : null;
        // Os extras são os da sessão mostrada: a aberta, senão a finalizada hoje.
        const sessaoMostrada = deste?.id ?? finalizadaHoje?.id ?? null;
        const [itens, opcoes] = await Promise.all([
          repo.itensDoTreino(treino.id, sessaoMostrada),
          repo.opcoesDoTreino(treino.id, sessaoMostrada),
        ]);
        const deloads = new Set(listaDeloads);
        const alternativas = alternativasDosItens(opcoes, catalogo, idsExtras(itens));
        const exercicioIds = [...new Set([...opcoes, ...alternativas].map((o) => o.exercicioId))];
        // Sessões de deload não contam como "última sessão" (ver escolherUltimasSessoes).
        const ultimas = escolherUltimasSessoes(await repo.candidatasUltima(u, exercicioIds), deloads);
        const sessoes = [...new Set([...ultimas.values()].map((l) => l.sessaoId))];
        const series = await repo.seriesDasSessoes(u, deste ? [...sessoes, deste.id] : sessoes);
        // A sugestão usa a meta do item em que a última sessão foi feita, que pode ser de
        // outro treino ou de um ciclo anterior.
        const doTreino = new Set(itens.map((i) => i.id));
        const sessoesUltimas = new Set(sessoes);
        const foraDoTreino = [
          ...new Set(series.filter((s) => sessoesUltimas.has(s.sessaoId) && !doTreino.has(s.itemId)).map((s) => s.itemId)),
        ];
        const itensUltimas = await repo.itensPorId(foraDoTreino);

        return c.json(
          montarTreino({
            hoje: data,
            ciclo,
            treino,
            itens,
            opcoes,
            alternativas,
            ultimas,
            seriesUltimas: series,
            itensUltimas,
            sessaoAberta: deste,
            seriesAbertas: series,
            finalizadaHoje,
            deloads,
            extrasDisponiveis: deste
              ? montarExtrasDisponiveis(catalogo, itens, opcoes, series.filter((s) => s.sessaoId === deste.id))
              : [],
          }),
          200,
        );
      })

      .post("/sessoes", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const corpo = await c.req.json<unknown>().catch(() => null);
        const treinoId = (corpo as { treinoId?: unknown } | null)?.treinoId;
        if (!Number.isInteger(treinoId) || (treinoId as number) <= 0) {
          return c.json({ erro: "treinoId deve ser um inteiro maior que 0." }, 400);
        }
        const data = hoje();
        const ciclo = await repo.cicloAtual(u, data);
        if (!ciclo) return c.json({ erro: SEM_CICLO }, 409);
        const treino = await repo.treinoDoCiclo(treinoId as number, ciclo.id);
        if (!treino) return c.json({ erro: "Treino não encontrado." }, 404);

        const decisao = decidirAbertura(await repo.sessaoAberta(u), treino.id, data);
        if (decisao.tipo === "conflito") return c.json(conflito(decisao.sessao), 409);
        if (decisao.tipo === "reaproveitar") {
          const { id, treinoId: t, data: d } = decisao.sessao;
          return c.json({ id, treinoId: t, data: d } satisfies RespostaSessao, 200);
        }
        try {
          const nova = await repo.abrirSessao(u, treino.id, data);
          return c.json({ id: nova.id, treinoId: nova.treinoId, data: nova.data } satisfies RespostaSessao, 201);
        } catch (e) {
          // Outra requisição abriu uma sessão entre a checagem e o insert: o índice
          // sessao_aberta_unq é a garantia final.
          if (!ehConflitoSessaoAberta(e)) throw e;
          const aberta = await repo.sessaoAberta(u);
          if (aberta) return c.json(conflito(aberta), 409);
          return c.json({ erro: "Já existe uma sessão aberta." }, 409);
        }
      })

      .put("/sessoes/:id/series", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const sessaoId = lerId(c.req.param("id"));
        const sessao = sessaoId === null ? null : await repo.sessaoDoUsuario(u, sessaoId);
        if (!sessao) return c.json({ erro: "Sessão não encontrada." }, 404);

        const lida = lerEntradaSerie(await c.req.json<unknown>().catch(() => null));
        if (!lida.ok) return c.json({ erro: lida.erro }, 400);
        const entrada = lida.entrada;

        const [itens, opcoes, series, catalogo] = await Promise.all([
          // Os itens do plano e os extras desta sessão: um extra de outra não aparece aqui.
          repo.itensDoTreino(sessao.treinoId, sessao.id),
          repo.opcoesDoTreino(sessao.treinoId, sessao.id),
          repo.seriesDasSessoes(u, [sessao.id]),
          repo.catalogo(),
        ]);
        const doItem = opcoes.filter((o) => o.itemId === entrada.itemId);
        const extras = idsExtras(itens);
        const recusa = validarSerie(entrada, {
          sessao,
          item: itens.find((i) => i.id === entrada.itemId) ?? null,
          // Uma variação do item ou um exercício do mesmo grupo.
          opcoes: [...doItem, ...alternativasDosItens(doItem, catalogo, extras)],
          exerciciosExtras: opcoes
            .filter((o) => extras.has(o.itemId) && o.itemId !== entrada.itemId)
            .map((o) => o.exercicioId),
          seriesDoItem: series.filter((s) => s.itemId === entrada.itemId),
        });
        if (recusa) return c.json({ erro: recusa.erro }, recusa.status);

        const s = await repo.upsertSerie(sessao.id, entrada);
        const { sessaoId: _, ...gravada } = s;
        return c.json(gravada satisfies SerieGravada, 200);
      })

      .delete("/sessoes/:id/series/:serieId", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const sessaoId = lerId(c.req.param("id"));
        const serieId = lerId(c.req.param("serieId"));
        const sessao = sessaoId === null ? null : await repo.sessaoDoUsuario(u, sessaoId);
        if (!sessao) return c.json({ erro: "Sessão não encontrada." }, 404);
        if (sessao.finalizadaEm !== null) return c.json({ erro: "A sessão já foi finalizada." }, 400);
        if (serieId === null || !(await repo.apagarSerie(u, sessao.id, serieId))) {
          return c.json({ erro: "Série não encontrada." }, 404);
        }
        return c.body(null, 204);
      })

      // Exercício extra: entra só nesta sessão, com meta automática (metaDoExtra).
      .post("/sessoes/:id/extras", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const sessaoId = lerId(c.req.param("id"));
        const sessao = sessaoId === null ? null : await repo.sessaoDoUsuario(u, sessaoId);
        if (!sessao) return c.json({ erro: "Sessão não encontrada." }, 404);
        if (sessao.finalizadaEm !== null) return c.json({ erro: "A sessão já foi finalizada." }, 400);
        const lido = lerExtra(await c.req.json<unknown>().catch(() => null));
        if (!lido.ok) return c.json({ erro: lido.erro }, 400);

        const [itens, opcoes, series, catalogo, doPlano] = await Promise.all([
          repo.itensDoTreino(sessao.treinoId, sessao.id),
          repo.opcoesDoTreino(sessao.treinoId, sessao.id),
          repo.seriesDasSessoes(u, [sessao.id]),
          repo.catalogo(),
          repo.itensDoCicloDoTreino(sessao.treinoId),
        ]);
        const exercicio = catalogo.find((e) => e.exercicioId === lido.exercicioId);
        if (!exercicio) return c.json({ erro: "Exercício não encontrado no catálogo." }, 400);
        const disponiveis = montarExtrasDisponiveis(catalogo, itens, opcoes, series);
        if (!disponiveis.some((e) => e.exercicioId === exercicio.exercicioId)) {
          return c.json({ erro: "Este exercício já está neste treino." }, 409);
        }
        const meta = metaParaExtra(exercicio, doPlano, catalogo, sessao.treinoId);
        const itemId = await repo.criarExtra(sessao, exercicio.exercicioId, meta);
        return c.json({ itemId } satisfies RespostaExtra, 201);
      })

      .delete("/sessoes/:id/extras/:itemId", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const sessaoId = lerId(c.req.param("id"));
        const itemId = lerId(c.req.param("itemId"));
        const sessao = sessaoId === null ? null : await repo.sessaoDoUsuario(u, sessaoId);
        if (!sessao) return c.json({ erro: "Sessão não encontrada." }, 404);
        if (sessao.finalizadaEm !== null) return c.json({ erro: "A sessão já foi finalizada." }, 400);
        const [itens, series] = await Promise.all([
          repo.itensDoTreino(sessao.treinoId, sessao.id),
          repo.seriesDasSessoes(u, [sessao.id]),
        ]);
        if (itemId === null || !idsExtras(itens).has(itemId)) {
          return c.json({ erro: "Exercício extra não encontrado." }, 404);
        }
        const comSeries = { erro: "Este exercício já tem séries. Apague-as antes de remover." };
        if (series.some((s) => s.itemId === itemId)) return c.json(comSeries, 409);
        // Outra requisição pode ter gravado uma série entre a checagem e o delete.
        if (!(await repo.apagarExtra(u, sessao.id, itemId))) return c.json(comSeries, 409);
        return c.body(null, 204);
      })

      .patch("/sessoes/:id", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const sessaoId = lerId(c.req.param("id"));
        // Vale com a sessão aberta ou finalizada: a observação não entra em nenhuma regra.
        const sessao = sessaoId === null ? null : await repo.sessaoDoUsuario(u, sessaoId);
        if (!sessao) return c.json({ erro: "Sessão não encontrada." }, 404);
        const lida = lerObservacao(await c.req.json<unknown>().catch(() => null));
        if (!lida.ok) return c.json({ erro: lida.erro }, 400);
        const gravada = await repo.gravarObservacao(u, sessao.id, lida.observacao);
        if (!gravada) return c.json({ erro: "Sessão não encontrada." }, 404);
        return c.json(gravada satisfies RespostaObservacao, 200);
      })

      .get("/historico", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const lidos = lerExercicios(c.req.query("exercicios"));
        if (!lidos.ok) return c.json({ erro: lidos.erro }, 400);
        // Todos os treinos e ciclos; sem paginação no MVP.
        const [linhas, deloads] = await Promise.all([repo.historico(u, lidos.ids), repo.deloads(u)]);
        const entradas = montarHistorico(linhas, new Set(deloads));
        return c.json({ entradas } satisfies RespostaHistorico, 200);
      })

      // Corrida e futebol: lançados depois, com data editável. Não dependem do ciclo.
      .get("/atividades", async (c) => {
        const u = c.get("usuarioId");
        const intervalo = lerIntervalo(c.req.query("de"), c.req.query("ate"), hoje());
        if (!intervalo.ok) return c.json({ erro: intervalo.erro }, 400);
        const linhas = await repositorio(c.env.DB).atividadesEntre(u, intervalo.de, intervalo.ate);
        return c.json({ atividades: linhas.map(montarAtividade) } satisfies RespostaAtividades, 200);
      })

      .post("/atividades", async (c) => {
        const u = c.get("usuarioId");
        const lida = lerAtividadeNova(await c.req.json<unknown>().catch(() => null), hoje());
        if (!lida.ok) return c.json({ erro: lida.erro }, 400);
        const criada = await repositorio(c.env.DB).criarAtividade(u, lida.atividade);
        return c.json(montarAtividade(criada) satisfies AtividadeResposta, 201);
      })

      .patch("/atividades/:id", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const id = lerId(c.req.param("id"));
        const atual = id === null ? null : await repo.atividade(u, id);
        if (!atual) return c.json({ erro: "Atividade não encontrada." }, 404);
        const lido = lerPatchAtividade(await c.req.json<unknown>().catch(() => null));
        if (!lido.ok) return c.json({ erro: lido.erro }, 400);
        // Valida o resultado completo, não só os campos enviados.
        const mesclada = mesclarPatch(atual, lido.patch, hoje());
        if (!mesclada.ok) return c.json({ erro: mesclada.erro }, 400);
        const gravada = await repo.atualizarAtividade(u, atual.id, mesclada.atividade);
        if (!gravada) return c.json({ erro: "Atividade não encontrada." }, 404);
        return c.json(montarAtividade(gravada) satisfies AtividadeResposta, 200);
      })

      .delete("/atividades/:id", async (c) => {
        const u = c.get("usuarioId");
        const id = lerId(c.req.param("id"));
        if (id === null || !(await repositorio(c.env.DB).apagarAtividade(u, id))) {
          return c.json({ erro: "Atividade não encontrada." }, 404);
        }
        return c.body(null, 204);
      })

      // Dobras e circunferências: uma avaliação por dia, comparada com a anterior por data.
      .get("/avaliacoes", async (c) => {
        const u = c.get("usuarioId");
        const linhas = await repositorio(c.env.DB).avaliacoes(u);
        return c.json({ avaliacoes: montarAvaliacoes(linhas) } satisfies RespostaAvaliacoes, 200);
      })

      .post("/avaliacoes", async (c) => {
        const u = c.get("usuarioId");
        const lida = lerAvaliacao(await c.req.json<unknown>().catch(() => null), hoje());
        if (!lida.ok) return c.json({ erro: lida.erro }, 400);
        const repo = repositorio(c.env.DB);
        try {
          await repo.criarAvaliacao(u, lida.avaliacao);
        } catch (e) {
          if (ehConflitoAvaliacao(e)) return c.json({ erro: ERRO_DATA_USADA }, 409);
          throw e;
        }
        return c.json(avaliacaoComparada(await repo.avaliacoes(u), lida.avaliacao.data), 201);
      })

      .put("/avaliacoes/:id", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const id = lerId(c.req.param("id"));
        const atual = id === null ? null : await repo.avaliacao(u, id);
        if (!atual) return c.json({ erro: "Avaliação não encontrada." }, 404);
        const lida = lerAvaliacao(await c.req.json<unknown>().catch(() => null), hoje());
        if (!lida.ok) return c.json({ erro: lida.erro }, 400);
        try {
          if (!(await repo.substituirAvaliacao(u, atual.id, lida.avaliacao))) {
            return c.json({ erro: "Avaliação não encontrada." }, 404);
          }
        } catch (e) {
          if (ehConflitoAvaliacao(e)) return c.json({ erro: ERRO_DATA_USADA }, 409);
          throw e;
        }
        return c.json(avaliacaoComparada(await repo.avaliacoes(u), lida.avaliacao.data), 200);
      })

      .delete("/avaliacoes/:id", async (c) => {
        const u = c.get("usuarioId");
        const id = lerId(c.req.param("id"));
        if (id === null || !(await repositorio(c.env.DB).apagarAvaliacao(u, id))) {
          return c.json({ erro: "Avaliação não encontrada." }, 404);
        }
        return c.body(null, 204);
      })

      // Volume da semana por músculo: feito (variação registrada) contra o planejado do ciclo atual.
      .get("/volume", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const data = hoje();
        const semana = lerSemana(c.req.query("semana"), data);
        if (!semana.ok) return c.json({ erro: semana.erro }, 400);
        const ciclo = await repo.cicloAtual(u, data);
        if (!ciclo) return c.json({ erro: SEM_CICLO }, 409);
        const fim = somarDias(semana.inicio, 6);
        const [series, itensPlanejados, deloads] = await Promise.all([
          repo.seriesEntre(u, semana.inicio, fim),
          repo.itensPlanejadosDoCiclo(ciclo.id),
          repo.deloads(u),
        ]);
        const exercicioIds = [...new Set([...series, ...itensPlanejados].map((x) => x.exercicioId))];
        const musculos = await repo.musculosDosExercicios(exercicioIds);
        return c.json(
          montarVolume({
            inicio: semana.inicio,
            inicioSemanaAtual: segundaDaSemana(data),
            series,
            itensPlanejados,
            musculos,
            deload: deloads.includes(semana.inicio),
          }) satisfies RespostaVolume,
          200,
        );
      })

      // Volume das últimas semanas, para o gráfico: a mesma montagem de /volume, uma vez por semana.
      .get("/volume/historico", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const data = hoje();
        const lidas = lerSemanas(c.req.query("semanas"));
        if (!lidas.ok) return c.json({ erro: lidas.erro }, 400);
        const ciclo = await repo.cicloAtual(u, data);
        if (!ciclo) return c.json({ erro: SEM_CICLO }, 409);
        const [series, itensPlanejados, deloads] = await Promise.all([
          repo.seriesEntre(u, inicioHistoricoVolume(data, lidas.semanas), somarDias(segundaDaSemana(data), 6)),
          repo.itensPlanejadosDoCiclo(ciclo.id),
          repo.deloads(u),
        ]);
        const exercicioIds = [...new Set([...series, ...itensPlanejados].map((x) => x.exercicioId))];
        const musculos = await repo.musculosDosExercicios(exercicioIds);
        return c.json(
          montarHistoricoVolume({
            hoje: data,
            semanas: lidas.semanas,
            cicloInicio: ciclo.dataInicio,
            series,
            itensPlanejados,
            musculos,
            deloads: new Set(deloads),
          }) satisfies RespostaHistoricoVolume,
          200,
        );
      })

      .post("/sessoes/:id/finalizar", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const sessaoId = lerId(c.req.param("id"));
        const sessao = sessaoId === null ? null : await repo.sessaoDoUsuario(u, sessaoId);
        if (!sessao) return c.json({ erro: "Sessão não encontrada." }, 404);
        if (sessao.finalizadaEm !== null) return c.json({ erro: "A sessão já foi finalizada." }, 400);

        const [itens, opcoes, series, deloads, catalogo] = await Promise.all([
          repo.itensDoTreino(sessao.treinoId, sessao.id),
          repo.opcoesDoTreino(sessao.treinoId, sessao.id),
          repo.seriesDasSessoes(u, [sessao.id]),
          repo.deloads(u),
          repo.catalogo(),
        ]);
        const comAlternativas = [...opcoes, ...alternativasDosItens(opcoes, catalogo, idsExtras(itens))];
        const finalizada = await repo.finalizarSessao(u, sessao.id);
        if (!finalizada?.finalizadaEm) return c.json({ erro: "A sessão já foi finalizada." }, 400);
        return c.json(
          {
            id: finalizada.id,
            finalizadaEm: finalizada.finalizadaEm,
            // A meta reduzida vale pela semana da sessão.
            faltam: faltamNaSessao(itens, comAlternativas, series, emSemanaDeload(sessao.data, new Set(deloads))),
          } satisfies RespostaFinalizar,
          200,
        );
      })

      // Semana de deload: só a atual ou a próxima podem ser marcadas ou desmarcadas.
      .post("/deloads", async (c) => {
        const u = c.get("usuarioId");
        const repo = repositorio(c.env.DB);
        const corpo = await c.req.json<unknown>().catch(() => null);
        const lida = lerSemanaDeload((corpo as { semanaInicio?: unknown } | null)?.semanaInicio, hoje());
        if (!lida.ok) return c.json({ erro: lida.erro }, 400);
        const jaMarcada = { erro: "Essa semana já está marcada como deload." };
        if ((await repo.deloads(u)).includes(lida.semana)) return c.json(jaMarcada, 409);
        try {
          await repo.criarDeload(u, lida.semana);
        } catch (e) {
          // Outra requisição marcou entre a checagem e o insert.
          if (ehConflitoDeload(e)) return c.json(jaMarcada, 409);
          throw e;
        }
        return c.json({ semanaInicio: lida.semana } satisfies RespostaDeload, 201);
      })

      .delete("/deloads/:semanaInicio", async (c) => {
        const u = c.get("usuarioId");
        const lida = lerSemanaDeload(c.req.param("semanaInicio"), hoje());
        if (!lida.ok) return c.json({ erro: lida.erro }, 400);
        if (!(await repositorio(c.env.DB).apagarDeload(u, lida.semana))) {
          return c.json({ erro: "Essa semana não está marcada como deload." }, 404);
        }
        return c.body(null, 204);
      })
  );
}

const app = criarApp();

/** Tipo usado pelo cliente RPC do Hono (hono/client). */
export type AppType = typeof app;

export default app;
