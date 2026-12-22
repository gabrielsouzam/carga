import { MUSCULOS, type Musculo, type MusculosExercicio, vagasPlanejadas, volumePorMusculo } from "@carga/domain";
import { describe, expect, it } from "vitest";
import { exerciciosDoPlano, plano } from "./plano";
import { CODIGOS_MUSCULO } from "./schema";

/*
 * Mapeamento de músculos do plano real e o volume planejado da semana, conferidos com os
 * números do documento do plano.
 */

const exercicios = exerciciosDoPlano();
const id = new Map(exercicios.map((e, i) => [e.nome, i + 1]));
const mapa = new Map<number, MusculosExercicio>(exercicios.map((e) => [id.get(e.nome)!, e.musculos]));

let idItem = 0;
const itens = plano.flatMap((t) =>
  t.itens.map((i) => ({ itemId: ++idItem, series: i.series, exercicioId: id.get(i.opcoes[0]!.nome)! })),
);
const planejado = Object.fromEntries(
  volumePorMusculo(vagasPlanejadas(itens), mapa).map((v) => [v.musculo, v.volume]),
) as Record<Musculo, { diretas: number; indiretas: number; total: number }>;

describe("músculos do plano", () => {
  it("o enum do schema é a lista do domain", () => {
    expect([...CODIGOS_MUSCULO]).toEqual([...MUSCULOS]);
  });

  it("todo exercício tem pelo menos um músculo direto", () => {
    for (const e of exercicios) expect(e.musculos.direto.length, e.nome).toBeGreaterThan(0);
  });

  it("nenhum músculo é direto e indireto no mesmo exercício, nem se repete", () => {
    for (const e of exercicios) {
      const todos = [...e.musculos.direto, ...e.musculos.indireto];
      expect(new Set(todos).size, e.nome).toBe(todos.length);
    }
  });

  it("as variações de um item têm o mesmo mapeamento", () => {
    for (const t of plano) {
      for (const i of t.itens) {
        const [padrao, ...outras] = i.opcoes;
        for (const o of outras) expect(o.musculos, `${t.nome}: ${o.nome}`).toEqual(padrao!.musculos);
      }
    }
  });

  it("os totais diretos da opção padrão batem com o documento", () => {
    const diretas = Object.fromEntries(MUSCULOS.map((m) => [m, planejado[m].diretas]));
    expect(diretas).toEqual({
      peito: 10,
      costas: 11,
      deltoide_lateral: 6,
      triceps: 4,
      biceps: 4,
      quadriceps: 10,
      posterior: 8,
      gluteo: 2,
      panturrilha: 6,
      abdomen: 6,
    });
  });

  it("o volume planejado da semana soma metade das indiretas", () => {
    expect(planejado).toEqual({
      peito: { diretas: 10, indiretas: 0, total: 10 },
      costas: { diretas: 11, indiretas: 0, total: 11 },
      deltoide_lateral: { diretas: 6, indiretas: 0, total: 6 },
      // 6 indiretas desde o peck deck no lugar do supino inclinado com halteres (Superior A).
      triceps: { diretas: 4, indiretas: 6, total: 7 },
      biceps: { diretas: 4, indiretas: 11, total: 9.5 },
      quadriceps: { diretas: 10, indiretas: 0, total: 10 },
      posterior: { diretas: 8, indiretas: 2, total: 9 },
      gluteo: { diretas: 2, indiretas: 10, total: 7 },
      panturrilha: { diretas: 6, indiretas: 0, total: 6 },
      abdomen: { diretas: 6, indiretas: 0, total: 6 },
    });
  });
});
