import type { ExercicioComDiretos } from "./alternativas";

/*
 * Exercício extra: um exercício do catálogo acrescentado a uma sessão, fora do plano. Vale
 * só naquela sessão. A meta é automática, porque a sugestão de carga precisa de uma.
 */

export interface MetaExtra {
  series: number;
  repsMin: number;
  repsMax: number;
  rirMin: number;
  rirMax: number;
  descansoMinSeg: number;
  descansoMaxSeg: number;
}

/** Um item do ciclo atual, com as opções dele. */
export interface ItemComMeta extends MetaExtra {
  treinoId: number;
  opcoes: ExercicioComDiretos[];
}

/** Sem nada parecido no plano: 3 × 10 a 15, RIR 1 a 2, 90 s. */
export const META_EXTRA_PADRAO: MetaExtra = {
  series: 3,
  repsMin: 10,
  repsMax: 15,
  rirMin: 1,
  rirMax: 2,
  descansoMinSeg: 90,
  descansoMaxSeg: 90,
};

/**
 * Meta de um extra: a do item do ciclo que tem o exercício; sem ele, a de um item com
 * músculo direto em comum; sem nenhum, a padrão. Nos dois casos, um item do treino da
 * sessão vem antes dos outros, e depois vale a ordem de `itens`.
 */
export function metaDoExtra(exercicio: ExercicioComDiretos, itens: ItemComMeta[], treinoId: number): MetaExtra {
  const preferir = (aceita: (o: ExercicioComDiretos) => boolean) => {
    const candidatos = itens.filter((i) => i.opcoes.some(aceita));
    return candidatos.find((i) => i.treinoId === treinoId) ?? candidatos[0];
  };
  const base =
    preferir((o) => o.exercicioId === exercicio.exercicioId) ??
    preferir((o) => o.direto.some((m) => exercicio.direto.includes(m))) ??
    META_EXTRA_PADRAO;
  const { series, repsMin, repsMax, rirMin, rirMax, descansoMinSeg, descansoMaxSeg } = base;
  return { series, repsMin, repsMax, rirMin, rirMax, descansoMinSeg, descansoMaxSeg };
}

/** Um item da sessão (do plano ou extra): a opção padrão e os exercícios das séries dele. */
export interface ItemEmUso {
  padrao: number | null;
  registrados: number[];
}

/**
 * O catálogo sem os exercícios em uso na sessão: em cada item, os registrados ou, sem
 * séries ainda, a opção padrão. Uma sessão não tem o mesmo exercício em dois itens.
 */
export function extrasDisponiveis<T extends { exercicioId: number }>(catalogo: T[], itens: ItemEmUso[]): T[] {
  const emUso = new Set(itens.flatMap((i) => (i.registrados.length > 0 ? i.registrados : [i.padrao])));
  return catalogo.filter((e) => !emUso.has(e.exercicioId));
}
