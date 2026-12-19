import {
  alvoRir,
  cargaDaSessao,
  diaDaSemana,
  emAdaptacao,
  type MetaItem,
  semanaDoCiclo,
  sugerirCarga,
} from "@carga/domain";
import { montarAtividade } from "./atividades";
import type {
  LinhaAtividade,
  LinhaCandidata,
  LinhaCiclo,
  LinhaItem,
  LinhaOpcao,
  LinhaSerie,
  LinhaSessaoAberta,
  LinhaTreino,
} from "./linhas";
import { faltamNaSessao } from "./sessoes";
import type { ItemDoTreino, OpcaoDoItem, RespostaHoje, RespostaTreino, SerieFeita, SerieGravada } from "./tipos";

/** Posição na semana começando na segunda: seg = 0 ... dom = 6. */
const ordemNaSemana = (dia: number) => (dia + 6) % 7;

const unicos = <T>(xs: T[]) => [...new Set(xs)];

export function montarHoje(p: {
  hoje: string;
  ciclo: LinhaCiclo;
  treinos: LinhaTreino[];
  sessaoAberta: LinhaSessaoAberta | null;
  /** Sessões finalizadas da semana (segunda a domingo de hoje), pela data local. */
  finalizadasNaSemana: { treinoId: number; data: string }[];
  /** Atividades da semana (segunda a domingo de hoje), da mais recente para a mais antiga. */
  atividadesDaSemana: LinhaAtividade[];
}): RespostaHoje {
  const semana = semanaDoCiclo(p.ciclo.dataInicio, p.hoje);
  const dia = diaDaSemana(p.hoje);
  const treinos = [...p.treinos].sort((a, b) => ordemNaSemana(a.diaSemana) - ordemNaSemana(b.diaSemana));
  return {
    data: p.hoje,
    semana,
    adaptacao: emAdaptacao(semana),
    treinoDoDia: treinos.find((t) => t.diaSemana === dia)?.id ?? null,
    treinos: treinos.map(({ id, nome, diaSemana, exercicios, ultimaData }) => ({
      id,
      nome,
      diaSemana,
      exercicios,
      ultimaData,
    })),
    sessaoAberta: p.sessaoAberta && {
      id: p.sessaoAberta.id,
      treinoId: p.sessaoAberta.treinoId,
      treinoNome: p.sessaoAberta.treinoNome,
      data: p.sessaoAberta.data,
      series: p.sessaoAberta.series,
    },
    finalizadasHoje: unicos(p.finalizadasNaSemana.filter((s) => s.data === p.hoje).map((s) => s.treinoId)),
    // Só musculação: as atividades vêm à parte, e a tela junta as duas na faixa da semana.
    diasFeitos: unicos(p.finalizadasNaSemana.map((s) => s.data)).sort(),
    atividadesDaSemana: p.atividadesDaSemana.map(montarAtividade),
  };
}

const ordemLado = (l: SerieFeita["lado"]) => (l === "E" ? 0 : l === "D" ? 1 : 0);

export function ordenarSeries<T extends SerieFeita>(series: T[]): T[] {
  return [...series].sort((a, b) => a.numero - b.numero || ordemLado(a.lado) - ordemLado(b.lado));
}

const serieFeita = ({ numero, lado, carga, reps, rir }: LinhaSerie): SerieFeita => ({ numero, lado, carga, reps, rir });

const serieGravada = (s: LinhaSerie): SerieGravada => ({
  ...serieFeita(s),
  id: s.id,
  itemId: s.itemId,
  exercicioId: s.exercicioId,
});

export function metaDoItem(item: LinhaItem): MetaItem {
  return { series: item.series, repsMin: item.repsMin, repsMax: item.repsMax, rirMin: item.rirMin, rirMax: item.rirMax };
}

function montarOpcao(
  item: LinhaItem,
  opcao: LinhaOpcao,
  ultima: LinhaCandidata | undefined,
  seriesUltimas: LinhaSerie[],
  itemPorId: Map<number, LinhaItem>,
): OpcaoDoItem {
  const { exercicioId, nome, padrao, tipoCarga, porLado, incremento } = opcao;
  const base = { exercicioId, nome, nomeCurto: opcao.nomeCurto ?? nome, padrao, tipoCarga, porLado, incremento };
  if (!ultima) return { ...base, ultima: null, sugestao: null };

  const linhas = seriesUltimas.filter((s) => s.sessaoId === ultima.sessaoId && s.exercicioId === exercicioId);
  const series = ordenarSeries(linhas.map(serieFeita));
  // A meta é a do item em que a última sessão foi feita (pode ser de outro treino ou de
  // um ciclo anterior); a semana é a da data dela, no ciclo dela. Nada disso é o de hoje.
  const itemDaSessao = (linhas[0] && itemPorId.get(linhas[0].itemId)) ?? item;
  const semanaDaSessao = semanaDoCiclo(ultima.cicloDataInicio, ultima.data);
  return {
    ...base,
    ultima: { data: ultima.data, series, carga: cargaDaSessao(series, tipoCarga) },
    sugestao: sugerirCarga(metaDoItem(itemDaSessao), { tipoCarga, porLado, incremento }, series, semanaDaSessao),
  };
}

export function montarTreino(p: {
  hoje: string;
  ciclo: LinhaCiclo;
  treino: { id: number; nome: string; diaSemana: number };
  itens: LinhaItem[];
  opcoes: LinhaOpcao[];
  /** Resultado de escolherUltimasSessoes. */
  ultimas: Map<number, LinhaCandidata>;
  /** Séries das sessões em `ultimas` (podem vir com outros exercícios, são filtradas aqui). */
  seriesUltimas: LinhaSerie[];
  /**
   * Itens das séries em `seriesUltimas` que não são deste treino (outro treino ou outro
   * ciclo). A sugestão usa a meta deles.
   */
  itensUltimas: LinhaItem[];
  sessaoAberta: { id: number; treinoId: number; data: string; observacao: string | null } | null;
  seriesAbertas: LinhaSerie[];
  /** A última sessão finalizada deste treino com a data de hoje. */
  finalizadaHoje: { id: number; observacao: string | null } | null;
}): RespostaTreino {
  const semana = semanaDoCiclo(p.ciclo.dataInicio, p.hoje);
  const itens = [...p.itens].sort((a, b) => a.ordem - b.ordem);
  const itemPorId = new Map([...p.itensUltimas, ...itens].map((i) => [i.id, i]));

  const itensResposta: ItemDoTreino[] = itens.map((item) => {
    const rir = alvoRir(metaDoItem(item), semana);
    const opcoes = p.opcoes
      .filter((o) => o.itemId === item.id)
      .sort((a, b) => Number(b.padrao) - Number(a.padrao))
      .map((o) => montarOpcao(item, o, p.ultimas.get(o.exercicioId), p.seriesUltimas, itemPorId));
    return {
      id: item.id,
      ordem: item.ordem,
      meta: {
        series: item.series,
        repsMin: item.repsMin,
        repsMax: item.repsMax,
        rir,
        descanso: { minSeg: item.descansoMinSeg, maxSeg: item.descansoMaxSeg },
        observacao: item.observacao,
      },
      opcoes,
    };
  });

  const aberta = p.sessaoAberta?.treinoId === p.treino.id ? p.sessaoAberta : null;
  const seriesAbertas = aberta ? p.seriesAbertas.filter((s) => s.sessaoId === aberta.id) : [];

  return {
    id: p.treino.id,
    nome: p.treino.nome,
    diaSemana: p.treino.diaSemana,
    semana,
    itens: itensResposta,
    sessaoAberta: aberta
      ? {
          id: aberta.id,
          data: aberta.data,
          faltam: faltamNaSessao(itens, p.opcoes, seriesAbertas),
          series: ordenarSeries(seriesAbertas.map(serieGravada)).sort((a, b) => a.itemId - b.itemId),
          observacao: aberta.observacao,
        }
      : null,
    finalizadaHoje: p.finalizadaHoje && { id: p.finalizadaHoje.id, observacao: p.finalizadaHoje.observacao },
  };
}
