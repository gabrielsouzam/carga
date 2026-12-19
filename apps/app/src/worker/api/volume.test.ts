import { describe, expect, it } from "vitest";
import type { LinhaExercicioMusculo, LinhaSerieVolume } from "./linhas";
import { lerSemana, mapaMusculos, montarVolume } from "./volume";

// Sábado, 19/12/2026: a semana atual começa na segunda, 14/12.
const HOJE = "2026-12-19";

describe("lerSemana", () => {
  it("sem parâmetro, usa a segunda-feira da semana de hoje", () => {
    expect(lerSemana(undefined, HOJE)).toEqual({ ok: true, inicio: "2026-12-14" });
  });

  it("aceita a semana atual e semanas passadas sem limite", () => {
    expect(lerSemana("2026-12-14", HOJE)).toEqual({ ok: true, inicio: "2026-12-14" });
    expect(lerSemana("2020-01-06", HOJE)).toEqual({ ok: true, inicio: "2020-01-06" });
  });

  it.each(["2026-13-01", "2026-02-30", "14/12/2026", ""])("recusa a data inválida %j", (s) => {
    expect(lerSemana(s, HOJE)).toEqual({ ok: false, erro: "semana deve ser uma data AAAA-MM-DD." });
  });

  it("recusa uma data que não é segunda-feira", () => {
    expect(lerSemana("2026-12-15", HOJE)).toEqual({ ok: false, erro: "semana deve ser uma segunda-feira." });
  });

  it("recusa semana futura", () => {
    expect(lerSemana("2026-12-21", HOJE)).toEqual({ ok: false, erro: "A semana não pode ser no futuro." });
  });
});

const SUPINO_BARRA = 20;
const SUPINO_MAQUINA = 21;
const LATERAL_CABO = 24;
const musculos: LinhaExercicioMusculo[] = [
  { exercicioId: SUPINO_BARRA, musculo: "peito", papel: "direto" },
  { exercicioId: SUPINO_BARRA, musculo: "triceps", papel: "indireto" },
  { exercicioId: SUPINO_MAQUINA, musculo: "peito", papel: "direto" },
  { exercicioId: SUPINO_MAQUINA, musculo: "triceps", papel: "indireto" },
  { exercicioId: LATERAL_CABO, musculo: "deltoide_lateral", papel: "direto" },
];
const serie = (p: Partial<LinhaSerieVolume>): LinhaSerieVolume => ({
  sessaoId: 5,
  itemId: 2,
  exercicioId: SUPINO_MAQUINA,
  numero: 1,
  lado: null,
  ...p,
});

describe("mapaMusculos", () => {
  it("separa diretos e indiretos por exercício", () => {
    expect(mapaMusculos(musculos).get(SUPINO_BARRA)).toEqual({ direto: ["peito"], indireto: ["triceps"] });
  });
});

describe("montarVolume", () => {
  const r = montarVolume({
    inicio: "2026-12-07",
    inicioSemanaAtual: "2026-12-14",
    series: [
      // Supino na máquina (variação), 2 séries, uma delas corrigida.
      serie({ numero: 1 }),
      serie({ numero: 1 }),
      serie({ numero: 2 }),
      // Elevação lateral no cabo por lado: série 1 completa, série 2 só a esquerda.
      serie({ itemId: 5, exercicioId: LATERAL_CABO, numero: 1, lado: "E" }),
      serie({ itemId: 5, exercicioId: LATERAL_CABO, numero: 1, lado: "D" }),
      serie({ itemId: 5, exercicioId: LATERAL_CABO, numero: 2, lado: "E" }),
    ],
    itensPlanejados: [
      { itemId: 2, series: 3, exercicioId: SUPINO_BARRA },
      { itemId: 5, series: 3, exercicioId: LATERAL_CABO },
    ],
    musculos,
    deload: false,
  });
  const de = (m: string) => r.musculos.find((x) => x.musculo === m)!;

  it("devolve o intervalo de segunda a domingo e a semana atual", () => {
    expect(r).toMatchObject({ inicio: "2026-12-07", fim: "2026-12-13", inicioSemanaAtual: "2026-12-14" });
  });

  it("lista todos os músculos na ordem, com o nome", () => {
    expect(r.musculos).toHaveLength(10);
    expect(r.musculos[0]).toMatchObject({ musculo: "peito", nome: "Peito" });
    expect(r.musculos[6]).toMatchObject({ musculo: "posterior", nome: "Posterior de coxa" });
  });

  it("conta o feito pela variação registrada, não pela padrão", () => {
    expect(de("peito").feito).toEqual({ diretas: 2, indiretas: 0, total: 2 });
    expect(de("triceps").feito).toEqual({ diretas: 0, indiretas: 2, total: 1 });
  });

  it("conta cada série por lado uma vez", () => {
    expect(de("deltoide_lateral").feito.diretas).toBe(2);
  });

  it("calcula o planejado pela opção padrão e pelas séries do item", () => {
    expect(de("peito").planejado).toEqual({ diretas: 3, indiretas: 0, total: 3 });
    expect(de("triceps").planejado).toEqual({ diretas: 0, indiretas: 3, total: 1.5 });
    expect(de("deltoide_lateral").planejado.diretas).toBe(3);
    expect(de("abdomen")).toMatchObject({ feito: { total: 0 }, planejado: { total: 0 } });
  });
});

describe("montarVolume na semana de deload", () => {
  it("usa a meta reduzida no planejado e não mexe no feito", () => {
    const r = montarVolume({
      inicio: "2026-12-14",
      inicioSemanaAtual: "2026-12-14",
      series: [serie({ numero: 1 })],
      itensPlanejados: [
        { itemId: 2, series: 3, exercicioId: SUPINO_BARRA },
        { itemId: 5, series: 2, exercicioId: LATERAL_CABO },
      ],
      musculos,
      deload: true,
    });
    const de = (m: string) => r.musculos.find((x) => x.musculo === m)!;
    expect(r.deload).toBe(true);
    expect(de("peito").planejado).toEqual({ diretas: 2, indiretas: 0, total: 2 });
    expect(de("triceps").planejado).toEqual({ diretas: 0, indiretas: 2, total: 1 });
    expect(de("deltoide_lateral").planejado.diretas).toBe(1);
    expect(de("peito").feito.diretas).toBe(1);
  });
});
