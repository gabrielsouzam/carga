import { cargaDaSessao, emSemanaDeload, houveProgressao } from "@carga/domain";
import type { LinhaHistorico } from "./linhas";
import { ordenarSeries } from "./montar";
import type { EntradaHistorico, SerieFeita } from "./tipos";
import { maisRecente } from "./ultima-sessao";

export const MAX_EXERCICIOS = 10;

/**
 * Lê `?exercicios=10,11`: ids inteiros positivos, sem repetidos, de 1 a 10. Duplicatas
 * são removidas.
 */
export function lerExercicios(
  texto: string | undefined,
): { ok: true; ids: number[] } | { ok: false; erro: string } {
  const partes = (texto ?? "").split(",").map((p) => p.trim());
  if (partes.every((p) => p === "")) return { ok: false, erro: "Informe os exercícios em ?exercicios=10,11." };
  if (!partes.every((p) => /^[1-9]\d*$/.test(p))) {
    return { ok: false, erro: "Os ids de exercício devem ser inteiros maiores que 0." };
  }
  const ids = [...new Set(partes.map(Number))];
  if (ids.length > MAX_EXERCICIOS) return { ok: false, erro: `No máximo ${MAX_EXERCICIOS} exercícios por vez.` };
  return { ok: true, ids };
}

type Grupo = { primeira: LinhaHistorico; series: SerieFeita[] };

/** Ordem da lista: a sessão aberta no topo, depois a mais recente primeiro. */
function antes(a: LinhaHistorico, b: LinhaHistorico): number {
  const abertaA = a.finalizadaEm === null;
  const abertaB = b.finalizadaEm === null;
  if (abertaA !== abertaB) return abertaA ? -1 : 1;
  if (a.sessaoId === b.sessaoId) return a.exercicioId - b.exercicioId;
  return maisRecente(a, b) ? -1 : 1;
}

/**
 * Histórico de exercícios: uma entrada por sessão e exercício, em qualquer treino e ciclo.
 * `subiu` compara com a sessão finalizada anterior do mesmo exercício (o hack só compara
 * com o hack). A sessão aberta vem no topo, marcada como em andamento, nunca serve de
 * anterior e não tem `subiu`. Uma sessão de semana de deload também nunca serve de anterior
 * (com metade das séries, não representa a carga de trabalho) e não tem `subiu`.
 */
export function montarHistorico(linhas: LinhaHistorico[], deloads: ReadonlySet<string> = new Set()): EntradaHistorico[] {
  const grupos = new Map<string, Grupo>();
  for (const l of linhas) {
    const chave = `${l.sessaoId}:${l.exercicioId}`;
    const g = grupos.get(chave) ?? { primeira: l, series: [] };
    g.series.push({ numero: l.numero, lado: l.lado, carga: l.carga, reps: l.reps, rir: l.rir });
    grupos.set(chave, g);
  }

  const ordenados = [...grupos.values()].sort((a, b) => antes(a.primeira, b.primeira));

  const ehDeload = (g: Grupo) => emSemanaDeload(g.primeira.data, deloads);

  return ordenados.map((g, i) => {
    const l = g.primeira;
    const series = ordenarSeries(g.series);
    const emAndamento = l.finalizadaEm === null;
    const deload = ehDeload(g);
    // A anterior é a próxima da lista (mais antiga) do mesmo exercício que já foi finalizada
    // e não é de deload.
    const anterior =
      emAndamento || deload
        ? undefined
        : ordenados
            .slice(i + 1)
            .find((o) => o.primeira.exercicioId === l.exercicioId && o.primeira.finalizadaEm !== null && !ehDeload(o));
    return {
      sessaoId: l.sessaoId,
      data: l.data,
      treinoNome: l.treinoNome,
      exercicioId: l.exercicioId,
      nome: l.nome,
      nomeCurto: l.nomeCurto ?? l.nome,
      tipoCarga: l.tipoCarga,
      observacao: l.observacao,
      series,
      carga: cargaDaSessao(series, l.tipoCarga),
      subiu: anterior ? houveProgressao(series, anterior.series, l.tipoCarga) : false,
      cargaAnterior: anterior ? cargaDaSessao(anterior.series, l.tipoCarga) : null,
      emAndamento,
      deload,
    };
  });
}
