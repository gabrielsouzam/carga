import { describe, expect, it } from "vitest";
import type { MusculosExercicio } from "./musculos";
import { type VagaVolume, vagasPlanejadas, volumePorMusculo } from "./volume";

const SUPINO = 1;
const LATERAL_CABO = 2;
const ROSCA = 3;
const mapa = new Map<number, MusculosExercicio>([
  [SUPINO, { direto: ["peito"], indireto: ["triceps"] }],
  [LATERAL_CABO, { direto: ["deltoide_lateral"], indireto: [] }],
  [ROSCA, { direto: ["biceps"], indireto: [] }],
]);

const vaga = (p: Partial<VagaVolume>): VagaVolume => ({
  sessaoId: 1,
  itemId: 1,
  exercicioId: SUPINO,
  numero: 1,
  lado: null,
  ...p,
});

const de = (r: ReturnType<typeof volumePorMusculo>, m: string) => r.find((x) => x.musculo === m)!.volume;

describe("volumePorMusculo", () => {
  it("devolve todos os músculos na ordem da lista, zerados sem séries", () => {
    const r = volumePorMusculo([], mapa);
    expect(r.map((x) => x.musculo)).toEqual([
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
    ]);
    expect(r.every((x) => x.volume.total === 0)).toBe(true);
  });

  it("série direta vale 1 e indireta vale 0,5", () => {
    const r = volumePorMusculo([vaga({ numero: 1 }), vaga({ numero: 2 }), vaga({ numero: 3 })], mapa);
    expect(de(r, "peito")).toEqual({ diretas: 3, indiretas: 0, total: 3 });
    expect(de(r, "triceps")).toEqual({ diretas: 0, indiretas: 3, total: 1.5 });
  });

  it("soma diretas e indiretas do mesmo músculo", () => {
    const series = [
      vaga({ itemId: 1, exercicioId: SUPINO, numero: 1 }),
      vaga({ itemId: 2, exercicioId: ROSCA, numero: 1 }),
      vaga({ itemId: 3, exercicioId: 9, numero: 1 }),
    ];
    const outroMapa = new Map(mapa).set(9, { direto: ["triceps"], indireto: ["peito"] });
    const r = volumePorMusculo(series, outroMapa);
    expect(de(r, "triceps")).toEqual({ diretas: 1, indiretas: 1, total: 1.5 });
    expect(de(r, "peito")).toEqual({ diretas: 1, indiretas: 1, total: 1.5 });
  });

  it("exercício por lado: esquerda e direita da mesma série contam 1", () => {
    const series = [
      vaga({ exercicioId: LATERAL_CABO, numero: 1, lado: "E" }),
      vaga({ exercicioId: LATERAL_CABO, numero: 1, lado: "D" }),
      vaga({ exercicioId: LATERAL_CABO, numero: 2, lado: "E" }),
      vaga({ exercicioId: LATERAL_CABO, numero: 2, lado: "D" }),
    ];
    expect(de(volumePorMusculo(series, mapa), "deltoide_lateral").diretas).toBe(2);
  });

  it("série por lado com um lado só registrado conta 1", () => {
    const series = [vaga({ exercicioId: LATERAL_CABO, numero: 1, lado: "D" })];
    expect(de(volumePorMusculo(series, mapa), "deltoide_lateral").diretas).toBe(1);
  });

  it("correção da mesma vaga não duplica", () => {
    expect(de(volumePorMusculo([vaga({}), vaga({})], mapa), "peito").diretas).toBe(1);
  });

  it("a mesma série em sessões ou itens diferentes conta separado", () => {
    const series = [vaga({ sessaoId: 1 }), vaga({ sessaoId: 2 }), vaga({ sessaoId: 2, itemId: 7 })];
    expect(de(volumePorMusculo(series, mapa), "peito").diretas).toBe(3);
  });

  it("exercício sem mapeamento não conta", () => {
    const r = volumePorMusculo([vaga({ exercicioId: 99 })], mapa);
    expect(r.every((x) => x.volume.total === 0)).toBe(true);
  });
});

describe("vagasPlanejadas", () => {
  it("gera uma vaga por série planejada, sem lado", () => {
    expect(vagasPlanejadas([{ itemId: 4, series: 2, exercicioId: LATERAL_CABO }])).toEqual([
      { sessaoId: 0, itemId: 4, exercicioId: LATERAL_CABO, numero: 1, lado: null },
      { sessaoId: 0, itemId: 4, exercicioId: LATERAL_CABO, numero: 2, lado: null },
    ]);
  });

  it("calcula o planejado com a mesma função, por lado contando as séries do item", () => {
    const itens = [
      { itemId: 1, series: 3, exercicioId: SUPINO },
      { itemId: 2, series: 3, exercicioId: LATERAL_CABO },
    ];
    const r = volumePorMusculo(vagasPlanejadas(itens), mapa);
    expect(de(r, "peito").total).toBe(3);
    expect(de(r, "triceps")).toEqual({ diretas: 0, indiretas: 3, total: 1.5 });
    expect(de(r, "deltoide_lateral").diretas).toBe(3);
  });
});
