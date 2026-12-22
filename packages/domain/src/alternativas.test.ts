import { describe, expect, it } from "vitest";
import { type ExercicioComDiretos, alternativasDoItem } from "./alternativas";

const e = (exercicioId: number, ...direto: ExercicioComDiretos["direto"]): ExercicioComDiretos => ({ exercicioId, direto });

const supinoReto = e(1, "peito");
const supinoInclinado = e(2, "peito");
const peckDeck = e(3, "peito");
const crucifixo = e(4, "peito");
const roscaInclinada = e(5, "biceps");
const roscaScottBarra = e(6, "biceps");
const roscaScottMaquina = e(7, "biceps");
const tricepsTesta = e(8, "triceps");
const elevacaoPelvica = e(9, "gluteo");
const catalogo = [supinoReto, supinoInclinado, peckDeck, crucifixo, roscaInclinada, roscaScottBarra, roscaScottMaquina, tricepsTesta, elevacaoPelvica];

describe("alternativas do mesmo grupo", () => {
  it("rosca Scott aceita a rosca inclinada, sem repetir as variações do item", () => {
    expect(alternativasDoItem([roscaScottBarra, roscaScottMaquina], catalogo)).toEqual([5]);
  });

  it("peito aceita os outros exercícios de peito, na ordem do catálogo", () => {
    expect(alternativasDoItem([crucifixo, peckDeck], catalogo)).toEqual([1, 2]);
  });

  it("só músculo direto conta: tríceps não vira alternativa do supino", () => {
    expect(alternativasDoItem([supinoReto], catalogo)).not.toContain(8);
  });

  it("sem músculo em comum, não há alternativa", () => {
    expect(alternativasDoItem([elevacaoPelvica], catalogo)).toEqual([]);
  });

  it("catálogo com o mesmo exercício duas vezes não duplica", () => {
    expect(alternativasDoItem([roscaScottBarra], [roscaInclinada, roscaInclinada])).toEqual([5]);
  });
});
