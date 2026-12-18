import type { Lado } from "./tipos";

/** Séries planejadas de um item, contando os dois lados num exercício por lado. */
export function seriesPlanejadas(series: number, porLado: boolean): number {
  return porLado ? series * 2 : series;
}

export interface ItemParaContar {
  series: number;
  porLado: boolean;
  /** Séries registradas na sessão para o item. */
  registradas: { numero: number; lado: Lado | null }[];
}

/**
 * Quantas séries planejadas ficaram sem registro. Conta vagas (número e lado):
 * registrar a mesma vaga duas vezes ou um número fora do plano não diminui a conta.
 */
export function seriesQueFaltam(itens: ItemParaContar[]): number {
  let faltam = 0;
  for (const item of itens) {
    const lados: (Lado | null)[] = item.porLado ? ["E", "D"] : [null];
    for (let numero = 1; numero <= item.series; numero++) {
      for (const lado of lados) {
        if (!item.registradas.some((r) => r.numero === numero && r.lado === lado)) faltam++;
      }
    }
  }
  return faltam;
}
