import { atividade, ciclo, deload, exercicio, exercicioMusculo, itemTreino, opcaoItem, serie, sessao, treino } from "@carga/db";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import type { SerieParaQueda } from "@carga/domain";
import type { CamposAtividade } from "./api/atividades";
import type {
  LinhaAtividade,
  LinhaCandidata,
  LinhaCiclo,
  LinhaExercicioMusculo,
  LinhaHistorico,
  LinhaItem,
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
  itensDoTreino(treinoId: number): Promise<LinhaItem[]>;
  opcoesDoTreino(treinoId: number): Promise<LinhaOpcao[]>;
  candidatasUltima(usuarioId: number, exercicioIds: number[]): Promise<LinhaCandidata[]>;
  seriesDasSessoes(usuarioId: number, sessaoIds: number[]): Promise<LinhaSerie[]>;
  sessaoDoUsuario(usuarioId: number, sessaoId: number): Promise<LinhaSessao | null>;
  item(itemId: number): Promise<LinhaItem | null>;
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
  /** Itens do ciclo com a opção padrão de cada um. */
  itensPlanejadosDoCiclo(cicloId: number): Promise<LinhaItemPlanejado[]>;
  musculosDosExercicios(exercicioIds: number[]): Promise<LinhaExercicioMusculo[]>;
  /** Segundas-feiras das semanas de deload do usuário. */
  deloads(usuarioId: number): Promise<string[]>;
  /** Marca a semana. Lança o erro do índice deload_usuario_semana_unq se já estiver marcada. */
  criarDeload(usuarioId: number, semanaInicio: string): Promise<void>;
  /** false se a semana não estava marcada. */
  apagarDeload(usuarioId: number, semanaInicio: string): Promise<boolean>;
  /** Séries das sessões finalizadas do usuário com data no intervalo, para o aviso por queda. */
  seriesFinalizadasEntre(usuarioId: number, de: string, ate: string): Promise<SerieParaQueda[]>;
}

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
          exercicios: sql<number>`(select count(*) from item_treino i where i.treino_id = "treino"."id")`,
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

    itensDoTreino(treinoId) {
      return db.select(colunasItem).from(itemTreino).where(eq(itemTreino.treinoId, treinoId)).orderBy(asc(itemTreino.ordem));
    },

    opcoesDoTreino(treinoId) {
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
        .where(eq(itemTreino.treinoId, treinoId));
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

    async item(itemId) {
      const [i] = await db.select(colunasItem).from(itemTreino).where(eq(itemTreino.id, itemId));
      return i ?? null;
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
        .where(eq(treino.cicloId, cicloId));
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
  };
}
