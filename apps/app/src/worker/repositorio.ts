import { atividade, avaliacao, ciclo, deload, exercicio, exercicioMusculo, itemTreino, medida, opcaoItem, serie, sessao, treino } from "@carga/db";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { MetaExtra, SerieParaQueda } from "@carga/domain";
import type { CamposAtividade } from "./api/atividades";
import type { CamposAvaliacao } from "./api/avaliacoes";
import type {
  LinhaAtividade,
  LinhaAvaliacao,
  LinhaCandidata,
  LinhaCiclo,
  LinhaExercicioCatalogo,
  LinhaExercicioMusculo,
  LinhaHistorico,
  LinhaItem,
  LinhaItemComOpcoes,
  LinhaItemPlanejado,
  LinhaOpcao,
  LinhaSerie,
  LinhaSerieVolume,
  LinhaSessao,
  LinhaSessaoAberta,
  LinhaTreino,
} from "./api/linhas";
import type { EntradaSerie } from "./api/validar-serie";
import { criarDb } from "./db";

/*
 * Atenção: num select, o Drizzle escreve as colunas sem o nome da tabela ("id", não
 * "treino"."id"). Em subconsulta correlacionada isso aponta para a tabela de dentro, então
 * ali os nomes vão escritos à mão e qualificados.
 *
 * Consultas finas, uma por método. Toda consulta de sessão filtra por usuario_id; as de
 * série, pelo join com sessão. Quem monta as respostas são as funções puras em api/.
 */
export interface Repositorio {
  cicloAtual(usuarioId: number, hoje: string): Promise<LinhaCiclo | null>;
  treinosDoCiclo(usuarioId: number, cicloId: number): Promise<LinhaTreino[]>;
  sessaoAberta(usuarioId: number): Promise<LinhaSessaoAberta | null>;
  /** Pela data local da sessão (sessao.data), nunca por finalizada_em. */
  finalizadasEntre(usuarioId: number, de: string, ate: string): Promise<{ treinoId: number; data: string }[]>;
  treinoDoCiclo(treinoId: number, cicloId: number): Promise<{ id: number; nome: string; diaSemana: number } | null>;
  /** Itens do plano e, com `sessaoId`, os extras daquela sessão. */
  itensDoTreino(treinoId: number, sessaoId: number | null): Promise<LinhaItem[]>;
  /** Opções dos mesmos itens de itensDoTreino. */
  opcoesDoTreino(treinoId: number, sessaoId: number | null): Promise<LinhaOpcao[]>;
  /** Itens do plano (sem extras) do ciclo a que o treino pertence, na ordem da semana. */
  itensDoCicloDoTreino(treinoId: number): Promise<LinhaItemComOpcoes[]>;
  /** Cria o item extra no fim da sessão, com a opção padrão, num batch só. Devolve o id do item. */
  criarExtra(sessao: { id: number; treinoId: number }, exercicioId: number, meta: MetaExtra): Promise<number>;
  /** false se o item não for um extra da sessão do usuário, ou se tiver séries. */
  apagarExtra(usuarioId: number, sessaoId: number, itemId: number): Promise<boolean>;
  candidatasUltima(usuarioId: number, exercicioIds: number[]): Promise<LinhaCandidata[]>;
  seriesDasSessoes(usuarioId: number, sessaoIds: number[]): Promise<LinhaSerie[]>;
  sessaoDoUsuario(usuarioId: number, sessaoId: number): Promise<LinhaSessao | null>;
  /** Itens por id, em qualquer treino e ciclo (para a meta da última sessão de um exercício). */
  itensPorId(itemIds: number[]): Promise<LinhaItem[]>;
  abrirSessao(usuarioId: number, treinoId: number, data: string): Promise<LinhaSessao>;
  upsertSerie(sessaoId: number, entrada: EntradaSerie): Promise<LinhaSerie>;
  /** false se a série não existir nesta sessão do usuário. */
  apagarSerie(usuarioId: number, sessaoId: number, serieId: number): Promise<boolean>;
  /** null se a sessão não estava aberta. */
  finalizarSessao(usuarioId: number, sessaoId: number): Promise<LinhaSessao | null>;
  /** Vale com a sessão aberta ou finalizada. null se a sessão não for do usuário. */
  gravarObservacao(
    usuarioId: number,
    sessaoId: number,
    observacao: string | null,
  ): Promise<{ id: number; observacao: string | null } | null>;
  /** A última sessão finalizada do treino com esta data local. */
  finalizadaDoTreinoNoDia(
    usuarioId: number,
    treinoId: number,
    data: string,
  ): Promise<{ id: number; observacao: string | null } | null>;
  /** Uma linha por série dos exercícios, em qualquer treino e ciclo, abertas e finalizadas. */
  historico(usuarioId: number, exercicioIds: number[]): Promise<LinhaHistorico[]>;
  /** Pela data local, da mais recente para a mais antiga. */
  atividadesEntre(usuarioId: number, de: string, ate: string): Promise<LinhaAtividade[]>;
  /** null se a atividade não for do usuário. */
  atividade(usuarioId: number, atividadeId: number): Promise<LinhaAtividade | null>;
  criarAtividade(usuarioId: number, dados: CamposAtividade): Promise<LinhaAtividade>;
  /** Grava todos os campos. null se a atividade não for do usuário. */
  atualizarAtividade(usuarioId: number, atividadeId: number, dados: CamposAtividade): Promise<LinhaAtividade | null>;
  /** false se a atividade não for do usuário. */
  apagarAtividade(usuarioId: number, atividadeId: number): Promise<boolean>;
  /** Séries das sessões do usuário com data no intervalo, abertas ou finalizadas. */
  seriesEntre(usuarioId: number, de: string, ate: string): Promise<LinhaSerieVolume[]>;
  /** Itens do plano do ciclo (sem extras) com a opção padrão de cada um. */
  itensPlanejadosDoCiclo(cicloId: number): Promise<LinhaItemPlanejado[]>;
  musculosDosExercicios(exercicioIds: number[]): Promise<LinhaExercicioMusculo[]>;
  /** Todos os exercícios, em ordem de id, com os músculos diretos (para a troca por um do mesmo grupo). */
  catalogo(): Promise<LinhaExercicioCatalogo[]>;
  /** Segundas-feiras das semanas de deload do usuário. */
  deloads(usuarioId: number): Promise<string[]>;
  /** Marca a semana. Lança o erro do índice deload_usuario_semana_unq se já estiver marcada. */
  criarDeload(usuarioId: number, semanaInicio: string): Promise<void>;
  /** false se a semana não estava marcada. */
  apagarDeload(usuarioId: number, semanaInicio: string): Promise<boolean>;
  /** Séries das sessões finalizadas do usuário com data no intervalo, para o aviso por queda. */
  seriesFinalizadasEntre(usuarioId: number, de: string, ate: string): Promise<SerieParaQueda[]>;
  /** Avaliações do usuário com as medidas, em qualquer ordem. */
  avaliacoes(usuarioId: number): Promise<LinhaAvaliacao[]>;
  /** null se a avaliação não for do usuário. */
  avaliacao(usuarioId: number, avaliacaoId: number): Promise<LinhaAvaliacao | null>;
  /** Avaliação e medidas num batch só. Lança o erro de avaliacao_usuario_data_unq se a data já tem avaliação. */
  criarAvaliacao(usuarioId: number, dados: CamposAvaliacao): Promise<LinhaAvaliacao>;
  /**
   * Substitui data, peso, observação e todas as medidas, num batch só. null se a avaliação não
   * for do usuário. Lança o erro de avaliacao_usuario_data_unq se a data nova já tem avaliação.
   */
  substituirAvaliacao(usuarioId: number, avaliacaoId: number, dados: CamposAvaliacao): Promise<LinhaAvaliacao | null>;
  /** Apaga as medidas e a avaliação no mesmo batch. false se a avaliação não for do usuário. */
  apagarAvaliacao(usuarioId: number, avaliacaoId: number): Promise<boolean>;
  /** Data local da avaliação mais recente do usuário, para o lembrete. */
  ultimaDataAvaliacao(usuarioId: number): Promise<string | null>;
}

const colunasAvaliacao = {
  id: avaliacao.id,
  data: avaliacao.data,
  pesoKg: avaliacao.pesoKg,
  observacao: avaliacao.observacao,
  criadoEm: avaliacao.criadoEm,
};

type Lote = [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]];

const colunasSerie = {
  id: serie.id,
  sessaoId: serie.sessaoId,
  itemId: serie.itemId,
  exercicioId: serie.exercicioId,
  numero: serie.numero,
  lado: serie.lado,
  carga: serie.carga,
  reps: serie.reps,
  rir: serie.rir,
};

const colunasSessao = {
  id: sessao.id,
  treinoId: sessao.treinoId,
  data: sessao.data,
  finalizadaEm: sessao.finalizadaEm,
};

const colunasItem = {
  id: itemTreino.id,
  treinoId: itemTreino.treinoId,
  ordem: itemTreino.ordem,
  series: itemTreino.series,
  repsMin: itemTreino.repsMin,
  repsMax: itemTreino.repsMax,
  rirMin: itemTreino.rirMin,
  rirMax: itemTreino.rirMax,
  descansoMinSeg: itemTreino.descansoMinSeg,
  descansoMaxSeg: itemTreino.descansoMaxSeg,
  observacao: itemTreino.observacao,
  sessaoId: itemTreino.sessaoId,
};

const colunasAtividade = {
  id: atividade.id,
  tipo: atividade.tipo,
  data: atividade.data,
  duracaoMin: atividade.duracaoMin,
  distanciaKm: atividade.distanciaKm,
  esforco: atividade.esforco,
  observacao: atividade.observacao,
  criadoEm: atividade.criadoEm,
};

type LinhaSerieSql = {
  id: number;
  sessao_id: number;
  item_id: number;
  exercicio_id: number;
  numero: number;
  lado: "E" | "D" | null;
  carga: number;
  reps: number;
  rir: number;
};

export function criarRepositorio(d1: D1Database): Repositorio {
  const db = criarDb(d1);
  /** Os itens do plano do treino e, com a sessão, os extras dela. */
  const itensVisiveis = (treinoId: number, sessaoId: number | null) =>
    and(
      eq(itemTreino.treinoId, treinoId),
      sessaoId === null ? isNull(itemTreino.sessaoId) : or(isNull(itemTreino.sessaoId), eq(itemTreino.sessaoId, sessaoId)),
    );

  return {
    async cicloAtual(usuarioId, hoje) {
      const [c] = await db
        .select({ id: ciclo.id, dataInicio: ciclo.dataInicio })
        .from(ciclo)
        .where(and(eq(ciclo.usuarioId, usuarioId), isNull(ciclo.dataFim), lte(ciclo.dataInicio, hoje)))
        .orderBy(desc(ciclo.dataInicio), desc(ciclo.id))
        .limit(1);
      return c ?? null;
    },

    treinosDoCiclo(usuarioId, cicloId) {
      return db
        .select({
          id: treino.id,
          nome: treino.nome,
          diaSemana: treino.diaSemana,
          exercicios: sql<number>`(select count(*) from item_treino i where i.treino_id = "treino"."id" and i.sessao_id is null)`,
          // Data local da sessão (sessao.data), nunca finalizada_em, que é UTC.
          ultimaData: sql<string | null>`(select max(s.data) from sessao s
            where s.treino_id = "treino"."id" and s.usuario_id = ${usuarioId} and s.finalizada_em is not null)`,
        })
        .from(treino)
        .where(eq(treino.cicloId, cicloId))
        .orderBy(asc(treino.diaSemana));
    },

    async sessaoAberta(usuarioId) {
      const [s] = await db
        .select({
          id: sessao.id,
          treinoId: sessao.treinoId,
          treinoNome: treino.nome,
          data: sessao.data,
          series: sql<number>`(select count(*) from serie x where x.sessao_id = "sessao"."id")`,
          observacao: sessao.observacao,
        })
        .from(sessao)
        .innerJoin(treino, eq(treino.id, sessao.treinoId))
        .where(and(eq(sessao.usuarioId, usuarioId), isNull(sessao.finalizadaEm)))
        .limit(1);
      return s ?? null;
    },

    finalizadasEntre(usuarioId, de, ate) {
      return db
        .select({ treinoId: sessao.treinoId, data: sessao.data })
        .from(sessao)
        .where(
          and(
            eq(sessao.usuarioId, usuarioId),
            isNotNull(sessao.finalizadaEm),
            gte(sessao.data, de),
            lte(sessao.data, ate),
          ),
        );
    },

    async treinoDoCiclo(treinoId, cicloId) {
      const [t] = await db
        .select({ id: treino.id, nome: treino.nome, diaSemana: treino.diaSemana })
        .from(treino)
        .where(and(eq(treino.id, treinoId), eq(treino.cicloId, cicloId)));
      return t ?? null;
    },

    itensDoTreino(treinoId, sessaoId) {
      return db
        .select(colunasItem)
        .from(itemTreino)
        .where(itensVisiveis(treinoId, sessaoId))
        .orderBy(asc(itemTreino.ordem), asc(itemTreino.id));
    },

    opcoesDoTreino(treinoId, sessaoId) {
      return db
        .select({
          itemId: opcaoItem.itemId,
          exercicioId: opcaoItem.exercicioId,
          nome: exercicio.nome,
          nomeCurto: exercicio.nomeCurto,
          padrao: opcaoItem.padrao,
          tipoCarga: exercicio.tipoCarga,
          porLado: exercicio.porLado,
          incremento: exercicio.incremento,
        })
        .from(opcaoItem)
        .innerJoin(itemTreino, eq(itemTreino.id, opcaoItem.itemId))
        .innerJoin(exercicio, eq(exercicio.id, opcaoItem.exercicioId))
        .where(itensVisiveis(treinoId, sessaoId));
    },

    async itensDoCicloDoTreino(treinoId) {
      const linhas = await db
        .select({ ...colunasItem, exercicioId: opcaoItem.exercicioId })
        .from(itemTreino)
        .innerJoin(treino, eq(treino.id, itemTreino.treinoId))
        .innerJoin(opcaoItem, eq(opcaoItem.itemId, itemTreino.id))
        .where(
          and(
            isNull(itemTreino.sessaoId),
            sql`${treino.cicloId} = (select t2.ciclo_id from treino t2 where t2.id = ${treinoId})`,
          ),
        )
        .orderBy(asc(treino.diaSemana), asc(itemTreino.ordem));
      const porId = new Map<number, LinhaItemComOpcoes>();
      for (const { exercicioId, ...i } of linhas) {
        const atual = porId.get(i.id) ?? { ...i, exercicioIds: [] };
        atual.exercicioIds.push(exercicioId);
        porId.set(i.id, atual);
      }
      return [...porId.values()];
    },

    async criarExtra(s, exercicioId, meta) {
      const [[criado]] = await db.batch([
        db
          .insert(itemTreino)
          .values({
            treinoId: s.treinoId,
            sessaoId: s.id,
            ordem: sql`(select coalesce(max(i.ordem), 0) + 1 from item_treino i where i.treino_id = ${s.treinoId} and (i.sessao_id is null or i.sessao_id = ${s.id}))`,
            ...meta,
          })
          .returning({ id: itemTreino.id }),
        // O id ainda não existe ao montar o batch: é o maior entre os extras da sessão.
        db.insert(opcaoItem).values({
          itemId: sql`(select max(i.id) from item_treino i where i.sessao_id = ${s.id})`,
          exercicioId,
          padrao: true,
        }),
      ]);
      return criado!.id;
    },

    async apagarExtra(usuarioId, sessaoId, itemId) {
      const extra = sql`(select i.id from item_treino i join sessao s on s.id = i.sessao_id
        where i.id = ${itemId} and s.id = ${sessaoId} and s.usuario_id = ${usuarioId}
          and not exists (select 1 from serie x where x.item_id = i.id))`;
      const [, apagados] = await db.batch([
        db.delete(opcaoItem).where(eq(opcaoItem.itemId, extra)),
        db.delete(itemTreino).where(eq(itemTreino.id, extra)).returning({ id: itemTreino.id }),
      ]);
      return apagados.length > 0;
    },

    async candidatasUltima(usuarioId, exercicioIds) {
      if (exercicioIds.length === 0) return [];
      // Uma linha por (exercício, sessão finalizada), em qualquer treino e ciclo.
      return db
        .selectDistinct({
          exercicioId: serie.exercicioId,
          sessaoId: sessao.id,
          data: sessao.data,
          criadoEm: sessao.criadoEm,
          finalizadaEm: sessao.finalizadaEm,
          cicloDataInicio: ciclo.dataInicio,
        })
        .from(serie)
        .innerJoin(sessao, eq(sessao.id, serie.sessaoId))
        .innerJoin(treino, eq(treino.id, sessao.treinoId))
        .innerJoin(ciclo, eq(ciclo.id, treino.cicloId))
        .where(
          and(eq(sessao.usuarioId, usuarioId), isNotNull(sessao.finalizadaEm), inArray(serie.exercicioId, exercicioIds)),
        );
    },

    async seriesDasSessoes(usuarioId, sessaoIds) {
      if (sessaoIds.length === 0) return [];
      return db
        .select(colunasSerie)
        .from(serie)
        .innerJoin(sessao, eq(sessao.id, serie.sessaoId))
        .where(and(eq(sessao.usuarioId, usuarioId), inArray(serie.sessaoId, sessaoIds)));
    },

    async sessaoDoUsuario(usuarioId, sessaoId) {
      const [s] = await db
        .select(colunasSessao)
        .from(sessao)
        .where(and(eq(sessao.id, sessaoId), eq(sessao.usuarioId, usuarioId)));
      return s ?? null;
    },

    async itensPorId(itemIds) {
      if (itemIds.length === 0) return [];
      return db.select(colunasItem).from(itemTreino).where(inArray(itemTreino.id, itemIds));
    },

    async abrirSessao(usuarioId, treinoId, data) {
      const [s] = await db.insert(sessao).values({ usuarioId, treinoId, data }).returning(colunasSessao);
      return s!;
    },

    async upsertSerie(sessaoId, e) {
      // O alvo do ON CONFLICT repete a expressão do índice serie_unq: lado nulo vira '-'.
      const linha = await d1
        .prepare(
          `insert into serie (sessao_id, item_id, exercicio_id, numero, lado, carga, reps, rir)
           values (?, ?, ?, ?, ?, ?, ?, ?)
           on conflict (sessao_id, item_id, numero, (case when lado is null then '-' else lado end))
           do update set exercicio_id = excluded.exercicio_id, carga = excluded.carga,
                         reps = excluded.reps, rir = excluded.rir
           returning id, sessao_id, item_id, exercicio_id, numero, lado, carga, reps, rir`,
        )
        .bind(sessaoId, e.itemId, e.exercicioId, e.numero, e.lado, e.carga, e.reps, e.rir)
        .first<LinhaSerieSql>();
      if (!linha) throw new Error("upsert da série não devolveu linha");
      return {
        id: linha.id,
        sessaoId: linha.sessao_id,
        itemId: linha.item_id,
        exercicioId: linha.exercicio_id,
        numero: linha.numero,
        lado: linha.lado,
        carga: linha.carga,
        reps: linha.reps,
        rir: linha.rir,
      };
    },

    async apagarSerie(usuarioId, sessaoId, serieId) {
      const apagadas = await db
        .delete(serie)
        .where(
          and(
            eq(serie.id, serieId),
            eq(serie.sessaoId, sessaoId),
            sql`exists (select 1 from ${sessao} where ${sessao.id} = ${serie.sessaoId} and ${sessao.usuarioId} = ${usuarioId})`,
          ),
        )
        .returning({ id: serie.id });
      return apagadas.length > 0;
    },

    async finalizarSessao(usuarioId, sessaoId) {
      const [s] = await db
        .update(sessao)
        .set({ finalizadaEm: sql`CURRENT_TIMESTAMP` })
        .where(and(eq(sessao.id, sessaoId), eq(sessao.usuarioId, usuarioId), isNull(sessao.finalizadaEm)))
        .returning(colunasSessao);
      return s ?? null;
    },

    async gravarObservacao(usuarioId, sessaoId, observacao) {
      const [s] = await db
        .update(sessao)
        .set({ observacao })
        .where(and(eq(sessao.id, sessaoId), eq(sessao.usuarioId, usuarioId)))
        .returning({ id: sessao.id, observacao: sessao.observacao });
      return s ?? null;
    },

    async finalizadaDoTreinoNoDia(usuarioId, treinoId, data) {
      const [s] = await db
        .select({ id: sessao.id, observacao: sessao.observacao })
        .from(sessao)
        .where(
          and(
            eq(sessao.usuarioId, usuarioId),
            eq(sessao.treinoId, treinoId),
            eq(sessao.data, data),
            isNotNull(sessao.finalizadaEm),
          ),
        )
        .orderBy(desc(sessao.criadoEm), desc(sessao.id))
        .limit(1);
      return s ?? null;
    },

    async historico(usuarioId, exercicioIds) {
      if (exercicioIds.length === 0) return [];
      return db
        .select({
          ...colunasSerie,
          data: sessao.data,
          criadoEm: sessao.criadoEm,
          finalizadaEm: sessao.finalizadaEm,
          observacao: sessao.observacao,
          treinoNome: treino.nome,
          nome: exercicio.nome,
          nomeCurto: exercicio.nomeCurto,
          tipoCarga: exercicio.tipoCarga,
        })
        .from(serie)
        .innerJoin(sessao, eq(sessao.id, serie.sessaoId))
        .innerJoin(treino, eq(treino.id, sessao.treinoId))
        .innerJoin(exercicio, eq(exercicio.id, serie.exercicioId))
        .where(and(eq(sessao.usuarioId, usuarioId), inArray(serie.exercicioId, exercicioIds)));
    },

    atividadesEntre(usuarioId, de, ate) {
      return db
        .select(colunasAtividade)
        .from(atividade)
        .where(and(eq(atividade.usuarioId, usuarioId), gte(atividade.data, de), lte(atividade.data, ate)))
        .orderBy(desc(atividade.data), desc(atividade.criadoEm), desc(atividade.id));
    },

    async atividade(usuarioId, atividadeId) {
      const [a] = await db
        .select(colunasAtividade)
        .from(atividade)
        .where(and(eq(atividade.id, atividadeId), eq(atividade.usuarioId, usuarioId)));
      return a ?? null;
    },

    async criarAtividade(usuarioId, dados) {
      const [a] = await db
        .insert(atividade)
        .values({ usuarioId, ...dados })
        .returning(colunasAtividade);
      return a!;
    },

    async atualizarAtividade(usuarioId, atividadeId, dados) {
      const [a] = await db
        .update(atividade)
        .set(dados)
        .where(and(eq(atividade.id, atividadeId), eq(atividade.usuarioId, usuarioId)))
        .returning(colunasAtividade);
      return a ?? null;
    },

    async apagarAtividade(usuarioId, atividadeId) {
      const apagadas = await db
        .delete(atividade)
        .where(and(eq(atividade.id, atividadeId), eq(atividade.usuarioId, usuarioId)))
        .returning({ id: atividade.id });
      return apagadas.length > 0;
    },

    seriesEntre(usuarioId, de, ate) {
      return db
        .select({
          sessaoId: serie.sessaoId,
          data: sessao.data,
          itemId: serie.itemId,
          exercicioId: serie.exercicioId,
          numero: serie.numero,
          lado: serie.lado,
        })
        .from(serie)
        .innerJoin(sessao, eq(sessao.id, serie.sessaoId))
        .where(and(eq(sessao.usuarioId, usuarioId), gte(sessao.data, de), lte(sessao.data, ate)));
    },

    itensPlanejadosDoCiclo(cicloId) {
      return db
        .select({ itemId: itemTreino.id, series: itemTreino.series, exercicioId: opcaoItem.exercicioId })
        .from(itemTreino)
        .innerJoin(treino, eq(treino.id, itemTreino.treinoId))
        .innerJoin(opcaoItem, and(eq(opcaoItem.itemId, itemTreino.id), eq(opcaoItem.padrao, true)))
        .where(and(eq(treino.cicloId, cicloId), isNull(itemTreino.sessaoId)));
    },

    async musculosDosExercicios(exercicioIds) {
      if (exercicioIds.length === 0) return [];
      return db
        .select({
          exercicioId: exercicioMusculo.exercicioId,
          musculo: exercicioMusculo.musculo,
          papel: exercicioMusculo.papel,
        })
        .from(exercicioMusculo)
        .where(inArray(exercicioMusculo.exercicioId, exercicioIds));
    },

    async catalogo() {
      const linhas = await db
        .select({
          exercicioId: exercicio.id,
          nome: exercicio.nome,
          nomeCurto: exercicio.nomeCurto,
          tipoCarga: exercicio.tipoCarga,
          porLado: exercicio.porLado,
          incremento: exercicio.incremento,
          musculo: exercicioMusculo.musculo,
        })
        .from(exercicio)
        .leftJoin(
          exercicioMusculo,
          and(eq(exercicioMusculo.exercicioId, exercicio.id), eq(exercicioMusculo.papel, "direto")),
        )
        .orderBy(asc(exercicio.id));
      const porId = new Map<number, LinhaExercicioCatalogo>();
      for (const { musculo, ...e } of linhas) {
        const atual = porId.get(e.exercicioId) ?? { ...e, direto: [] };
        if (musculo) atual.direto.push(musculo);
        porId.set(e.exercicioId, atual);
      }
      return [...porId.values()];
    },

    async deloads(usuarioId) {
      const linhas = await db
        .select({ semanaInicio: deload.semanaInicio })
        .from(deload)
        .where(eq(deload.usuarioId, usuarioId));
      return linhas.map((l) => l.semanaInicio);
    },

    async criarDeload(usuarioId, semanaInicio) {
      await db.insert(deload).values({ usuarioId, semanaInicio });
    },

    async apagarDeload(usuarioId, semanaInicio) {
      const apagados = await db
        .delete(deload)
        .where(and(eq(deload.usuarioId, usuarioId), eq(deload.semanaInicio, semanaInicio)))
        .returning({ id: deload.id });
      return apagados.length > 0;
    },

    seriesFinalizadasEntre(usuarioId, de, ate) {
      return db
        .select({
          sessaoId: sessao.id,
          data: sessao.data,
          criadoEm: sessao.criadoEm,
          exercicioId: serie.exercicioId,
          tipoCarga: exercicio.tipoCarga,
          carga: serie.carga,
          lado: serie.lado,
        })
        .from(serie)
        .innerJoin(sessao, eq(sessao.id, serie.sessaoId))
        .innerJoin(exercicio, eq(exercicio.id, serie.exercicioId))
        .where(
          and(
            eq(sessao.usuarioId, usuarioId),
            isNotNull(sessao.finalizadaEm),
            gte(sessao.data, de),
            lte(sessao.data, ate),
          ),
        );
    },

    async avaliacoes(usuarioId) {
      const [linhas, medidas] = await Promise.all([
        db.select(colunasAvaliacao).from(avaliacao).where(eq(avaliacao.usuarioId, usuarioId)),
        db
          .select({ avaliacaoId: medida.avaliacaoId, ponto: medida.ponto, valor: medida.valor })
          .from(medida)
          .innerJoin(avaliacao, eq(avaliacao.id, medida.avaliacaoId))
          .where(eq(avaliacao.usuarioId, usuarioId)),
      ]);
      return linhas.map((l) => ({
        ...l,
        medidas: medidas.filter((m) => m.avaliacaoId === l.id).map(({ ponto, valor }) => ({ ponto, valor })),
      }));
    },

    async avaliacao(usuarioId, avaliacaoId) {
      const [linhas, medidas] = await Promise.all([
        db
          .select(colunasAvaliacao)
          .from(avaliacao)
          .where(and(eq(avaliacao.id, avaliacaoId), eq(avaliacao.usuarioId, usuarioId))),
        db
          .select({ ponto: medida.ponto, valor: medida.valor })
          .from(medida)
          .innerJoin(avaliacao, eq(avaliacao.id, medida.avaliacaoId))
          .where(and(eq(medida.avaliacaoId, avaliacaoId), eq(avaliacao.usuarioId, usuarioId))),
      ]);
      const linha = linhas[0];
      return linha ? { ...linha, medidas } : null;
    },

    async criarAvaliacao(usuarioId, dados) {
      // O id ainda não existe: as medidas o acham pela data, única por usuário. Tudo num batch
      // só, para não sobrar avaliação sem medidas se algo falhar no meio.
      const idPelaData = sql`(select "avaliacao"."id" from "avaliacao" where "avaliacao"."usuario_id" = ${usuarioId} and "avaliacao"."data" = ${dados.data})`;
      const lote: Lote = [
        db
          .insert(avaliacao)
          .values({ usuarioId, data: dados.data, pesoKg: dados.pesoKg, observacao: dados.observacao })
          .returning({ id: avaliacao.id }),
      ];
      if (dados.medidas.length > 0) {
        lote.push(db.insert(medida).values(dados.medidas.map((m) => ({ avaliacaoId: idPelaData, ...m }))));
      }
      const [[criada]] = (await db.batch(lote)) as [{ id: number }[]];
      return (await this.avaliacao(usuarioId, criada!.id))!;
    },

    async substituirAvaliacao(usuarioId, avaliacaoId, dados) {
      const doUsuario = and(eq(avaliacao.id, avaliacaoId), eq(avaliacao.usuarioId, usuarioId));
      const [existe] = await db.select({ id: avaliacao.id }).from(avaliacao).where(doUsuario);
      if (!existe) return null;
      const idDoUsuario = sql`(select "avaliacao"."id" from "avaliacao" where "avaliacao"."id" = ${avaliacaoId} and "avaliacao"."usuario_id" = ${usuarioId})`;
      const lote: Lote = [
        db
          .update(avaliacao)
          .set({ data: dados.data, pesoKg: dados.pesoKg, observacao: dados.observacao })
          .where(doUsuario),
        db.delete(medida).where(eq(medida.avaliacaoId, idDoUsuario)),
      ];
      if (dados.medidas.length > 0) {
        lote.push(db.insert(medida).values(dados.medidas.map((m) => ({ avaliacaoId: idDoUsuario, ...m }))));
      }
      await db.batch(lote);
      return this.avaliacao(usuarioId, avaliacaoId);
    },

    async apagarAvaliacao(usuarioId, avaliacaoId) {
      const idDoUsuario = sql`(select "avaliacao"."id" from "avaliacao" where "avaliacao"."id" = ${avaliacaoId} and "avaliacao"."usuario_id" = ${usuarioId})`;
      const [, apagadas] = await db.batch([
        db.delete(medida).where(eq(medida.avaliacaoId, idDoUsuario)),
        db
          .delete(avaliacao)
          .where(and(eq(avaliacao.id, avaliacaoId), eq(avaliacao.usuarioId, usuarioId)))
          .returning({ id: avaliacao.id }),
      ]);
      return apagadas.length > 0;
    },

    async ultimaDataAvaliacao(usuarioId) {
      const [ultima] = await db
        .select({ data: avaliacao.data })
        .from(avaliacao)
        .where(eq(avaliacao.usuarioId, usuarioId))
        .orderBy(desc(avaliacao.data))
        .limit(1);
      return ultima?.data ?? null;
    },
  };
}
