/*
 * Músculos usados no volume semanal. A ordem da lista é a ordem de exibição.
 */

export const MUSCULOS = [
  "peito",
  "costas",
  "deltoide_lateral",
  "triceps",
  "biceps",
  "quadriceps",
  "posterior",
  "gluteo",
  "panturrilha",
  "abdomen",
] as const;
export type Musculo = (typeof MUSCULOS)[number];

export const NOME_MUSCULO: Record<Musculo, string> = {
  peito: "Peito",
  costas: "Costas",
  deltoide_lateral: "Deltoide lateral",
  triceps: "Tríceps",
  biceps: "Bíceps",
  quadriceps: "Quadríceps",
  posterior: "Posterior de coxa",
  gluteo: "Glúteo",
  panturrilha: "Panturrilha",
  abdomen: "Abdômen",
};

export const PAPEIS_MUSCULO = ["direto", "indireto"] as const;
export type PapelMusculo = (typeof PAPEIS_MUSCULO)[number];

/** Músculos de um exercício. Um músculo aparece em no máximo um dos dois. */
export interface MusculosExercicio {
  direto: Musculo[];
  indireto: Musculo[];
}
