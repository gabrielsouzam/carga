/** Como a carga de um exercício é medida. */
export type TipoCarga =
  /** Peso levantado. Progredir é aumentar. */
  | "normal"
  /** Assistência, como a barra fixa no graviton. Progredir é diminuir. */
  | "assistida"
  /** Peso do corpo. A carga é o peso extra, começa em 0. */
  | "corporal";

/** Lado da série em exercícios unilaterais. */
export type Lado = "E" | "D";

export interface FaixaRir {
  min: number;
  max: number;
}

/** O que o plano pede para um item de treino. */
export interface MetaItem {
  series: number;
  repsMin: number;
  repsMax: number;
  rirMin: number;
  rirMax: number;
}

/** Dados do exercício que afetam a progressão. */
export interface ExercicioProgressao {
  tipoCarga: TipoCarga;
  porLado: boolean;
  /** Menor salto de carga do equipamento, em kg. */
  incremento: number;
}

export interface SerieRegistrada {
  carga: number;
  reps: number;
  rir: number;
  /** null em exercícios que não são por lado. */
  lado: Lado | null;
}

export interface SugestaoCarga {
  cargaAtual: number;
  novaCarga: number;
  direcao: "subir" | "descer";
}
