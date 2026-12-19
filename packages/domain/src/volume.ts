import { MUSCULOS, type Musculo, type MusculosExercicio } from "./musculos";
import type { Lado } from "./tipos";

/*
 * Volume semanal por músculo: série direta vale 1, indireta vale 0,5. Não interfere em
 * progressão nem em sugestão de carga.
 */

/** Uma série registrada (ou planejada) como vaga: sessão, item, número e lado. */
export interface VagaVolume {
  sessaoId: number;
  itemId: number;
  /** O exercício feito de verdade (a variação registrada). */
  exercicioId: number;
  numero: number;
  lado: Lado | null;
}

export interface Volume {
  diretas: number;
  indiretas: number;
  /** Diretas mais metade das indiretas. */
  total: number;
}

export interface VolumeMusculo {
  musculo: Musculo;
  volume: Volume;
}

/**
 * Séries diretas, indiretas e total por músculo, na ordem de MUSCULOS. Conta vagas juntando
 * sessão, item e número: os dois lados de uma série por lado contam 1, um lado só também
 * conta 1, e corrigir a mesma vaga não duplica. Exercício sem mapeamento não conta.
 */
export function volumePorMusculo(series: VagaVolume[], mapa: ReadonlyMap<number, MusculosExercicio>): VolumeMusculo[] {
  const vagas = new Map<string, number>();
  for (const s of series) {
    const chave = `${s.sessaoId}|${s.itemId}|${s.numero}`;
    if (!vagas.has(chave)) vagas.set(chave, s.exercicioId);
  }

  const diretas = new Map<Musculo, number>();
  const indiretas = new Map<Musculo, number>();
  for (const exercicioId of vagas.values()) {
    const m = mapa.get(exercicioId);
    if (!m) continue;
    for (const musculo of m.direto) diretas.set(musculo, (diretas.get(musculo) ?? 0) + 1);
    for (const musculo of m.indireto) indiretas.set(musculo, (indiretas.get(musculo) ?? 0) + 1);
  }

  return MUSCULOS.map((musculo) => {
    const d = diretas.get(musculo) ?? 0;
    const i = indiretas.get(musculo) ?? 0;
    return { musculo, volume: { diretas: d, indiretas: i, total: d + i / 2 } };
  });
}

export interface ItemPlanejadoVolume {
  itemId: number;
  /** Séries do item. Num exercício por lado, cada série conta uma vez. */
  series: number;
  /** A opção padrão do item. */
  exercicioId: number;
}

/** Vagas do plano da semana, para calcular o planejado com volumePorMusculo. */
export function vagasPlanejadas(itens: ItemPlanejadoVolume[]): VagaVolume[] {
  return itens.flatMap((item) =>
    Array.from({ length: item.series }, (_, i) => ({
      sessaoId: 0,
      itemId: item.itemId,
      exercicioId: item.exercicioId,
      numero: i + 1,
      lado: null,
    })),
  );
}
