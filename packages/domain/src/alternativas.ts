import type { Musculo } from "./musculos";

/*
 * Troca de exercício por um do mesmo grupo: no Registro, além das variações do item
 * (opcao_item), dá para escolher qualquer exercício do catálogo que trabalhe o mesmo
 * músculo de forma direta (rosca inclinada no lugar da rosca Scott). A progressão continua
 * por exercício: a alternativa tem o histórico dela.
 */

export interface ExercicioComDiretos {
  exercicioId: number;
  /** Músculos diretos do exercício (exercicio_musculo com papel direto). */
  direto: readonly Musculo[];
}

/**
 * Exercícios do catálogo com pelo menos um músculo direto em comum com os diretos das
 * opções do item, sem as próprias opções, na ordem do catálogo.
 */
export function alternativasDoItem(opcoes: ExercicioComDiretos[], catalogo: ExercicioComDiretos[]): number[] {
  const doItem = new Set(opcoes.map((o) => o.exercicioId));
  const diretos = new Set(opcoes.flatMap((o) => o.direto));
  const vistos = new Set<number>();
  const alternativas: number[] = [];
  for (const e of catalogo) {
    if (doItem.has(e.exercicioId) || vistos.has(e.exercicioId)) continue;
    if (!e.direto.some((m) => diretos.has(m))) continue;
    vistos.add(e.exercicioId);
    alternativas.push(e.exercicioId);
  }
  return alternativas;
}
