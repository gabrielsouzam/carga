import { describe, expect, it } from "vitest";
import { alternativasDosItens } from "./alternativas";
import { opcao } from "./fixtures";
import type { LinhaExercicioCatalogo } from "./linhas";

const ex = (exercicioId: number, direto: LinhaExercicioCatalogo["direto"], p: Partial<LinhaExercicioCatalogo> = {}) => ({
  exercicioId,
  nome: `Exercício ${exercicioId}`,
  nomeCurto: `E${exercicioId}`,
  tipoCarga: "normal" as const,
  porLado: false,
  incremento: 2,
  direto,
  ...p,
});

describe("alternativasDosItens", () => {
  const catalogo = [ex(1, ["biceps"]), ex(2, ["biceps"]), ex(3, ["biceps"]), ex(4, ["peito"]), ex(5, ["peito"], { porLado: true })];

  it("lista, por item, os exercícios do mesmo grupo como opções não padrão", () => {
    const opcoes = [
      opcao({ itemId: 7, exercicioId: 2 }),
      opcao({ itemId: 7, exercicioId: 3, padrao: false }),
      opcao({ itemId: 8, exercicioId: 4 }),
    ];
    expect(alternativasDosItens(opcoes, catalogo, new Set())).toEqual([
      { itemId: 7, exercicioId: 1, nome: "Exercício 1", nomeCurto: "E1", padrao: false, tipoCarga: "normal", porLado: false, incremento: 2 },
      { itemId: 8, exercicioId: 5, nome: "Exercício 5", nomeCurto: "E5", padrao: false, tipoCarga: "normal", porLado: true, incremento: 2 },
    ]);
  });

  it("um extra não tem alternativas e sai das alternativas dos outros itens", () => {
    const opcoes = [opcao({ itemId: 7, exercicioId: 2 }), opcao({ itemId: 9, exercicioId: 3 })];
    const r = alternativasDosItens(opcoes, catalogo, new Set([9]));
    expect(r.map((o) => [o.itemId, o.exercicioId])).toEqual([[7, 1]]);
  });

  it("opção fora do catálogo não tem músculo e não gera alternativa", () => {
    expect(alternativasDosItens([opcao({ itemId: 7, exercicioId: 99 })], catalogo, new Set())).toEqual([]);
  });
});
