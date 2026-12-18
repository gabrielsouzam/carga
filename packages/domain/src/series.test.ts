import { describe, expect, it } from "vitest";
import { seriesPlanejadas, seriesQueFaltam } from "./series";

describe("seriesPlanejadas", () => {
  it("conta os dois lados em exercício por lado", () => {
    expect(seriesPlanejadas(3, false)).toBe(3);
    expect(seriesPlanejadas(3, true)).toBe(6);
  });
});

describe("seriesQueFaltam", () => {
  it("sem nada registrado, faltam todas as séries planejadas", () => {
    expect(
      seriesQueFaltam([
        { series: 3, porLado: false, registradas: [] },
        { series: 2, porLado: true, registradas: [] },
      ]),
    ).toBe(7);
  });

  it("no exercício por lado, cada lado é uma série", () => {
    const registradas = [
      { numero: 1, lado: "E" as const },
      { numero: 1, lado: "D" as const },
      { numero: 2, lado: "E" as const },
    ];
    expect(seriesQueFaltam([{ series: 3, porLado: true, registradas }])).toBe(3);
  });

  it("não conta duas vezes a mesma vaga nem vagas fora do plano", () => {
    const registradas = [
      { numero: 1, lado: null },
      { numero: 1, lado: null },
      { numero: 4, lado: null },
    ];
    expect(seriesQueFaltam([{ series: 3, porLado: false, registradas }])).toBe(2);
  });

  it("lado preenchido não vale como série num exercício que não é por lado", () => {
    expect(seriesQueFaltam([{ series: 1, porLado: false, registradas: [{ numero: 1, lado: "E" }] }])).toBe(1);
  });

  it("com tudo feito, faltam 0", () => {
    const registradas = [1, 2].flatMap((numero) => [
      { numero, lado: "E" as const },
      { numero, lado: "D" as const },
    ]);
    expect(seriesQueFaltam([{ series: 2, porLado: true, registradas }])).toBe(0);
  });
});
