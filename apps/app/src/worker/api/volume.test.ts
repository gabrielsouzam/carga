import { describe, expect, it } from "vitest";
import type { LinhaExercicioMusculo, LinhaSerieVolume } from "./linhas";
import { lerSemana, lerSemanas, mapaMusculos, montarHistoricoVolume, montarVolume } from "./volume";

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
  data: "2026-12-08",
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

describe("lerSemanas", () => {
  it("sem parâmetro, 12 semanas", () => {
    expect(lerSemanas(undefined)).toEqual({ ok: true, semanas: 12 });
  });

  it("aceita de 1 a 26", () => {
    expect(lerSemanas("1")).toEqual({ ok: true, semanas: 1 });
    expect(lerSemanas("26")).toEqual({ ok: true, semanas: 26 });
  });

  it.each(["0", "27", "abc", "", "1.5", "-3", "012x"])("recusa %j", (s) => {
    expect(lerSemanas(s)).toEqual({ ok: false, erro: "semanas deve ser um inteiro de 1 a 26." });
  });
});

describe("montarHistoricoVolume", () => {
  const base = {
    hoje: HOJE,
    semanas: 12,
    // O ciclo começou na quarta, 02/12: a semana de 30/11 já tem planejado.
    cicloInicio: "2026-12-02",
    itensPlanejados: [{ itemId: 2, series: 3, exercicioId: SUPINO_BARRA }],
    musculos,
    deloads: new Set(["2026-12-07"]),
  };
  const r = montarHistoricoVolume({
    ...base,
    series: [
      serie({ sessaoId: 1, data: "2026-11-24", numero: 1 }),
      serie({ sessaoId: 1, data: "2026-11-24", numero: 2 }),
      serie({ sessaoId: 2, data: "2026-12-08", numero: 1 }),
      serie({ sessaoId: 3, data: "2026-12-19", numero: 1 }),
      serie({ sessaoId: 3, data: "2026-12-19", numero: 2 }),
      serie({ sessaoId: 3, data: "2026-12-19", numero: 3 }),
    ],
  });
  const peito = (inicio: string) => r.semanas.find((s) => s.inicio === inicio)!.musculos.find((m) => m.musculo === "peito")!;

  it("12 semanas em ordem, da mais antiga até a atual", () => {
    expect(r.semanas).toHaveLength(12);
    expect(r.semanas[0]!.inicio).toBe("2026-09-28");
    expect(r.semanas.at(-1)!.inicio).toBe("2026-12-14");
    for (let i = 1; i < r.semanas.length; i++) expect(r.semanas[i]!.inicio > r.semanas[i - 1]!.inicio).toBe(true);
    expect(r.semanas.at(-1)!.fim).toBe("2026-12-20");
  });

  it("a semana atual fica em andamento e só ela", () => {
    expect(r.semanas.filter((s) => s.emAndamento).map((s) => s.inicio)).toEqual(["2026-12-14"]);
  });

  it("feito por semana, pela data da sessão", () => {
    expect(peito("2026-11-23").feito.total).toBe(2);
    expect(peito("2026-12-07").feito.total).toBe(1);
    expect(peito("2026-12-14").feito.total).toBe(3);
    expect(peito("2026-11-30").feito.total).toBe(0);
  });

  it("semana de deload marcada, com o planejado reduzido", () => {
    const s = r.semanas.find((x) => x.inicio === "2026-12-07")!;
    expect(s.deload).toBe(true);
    expect(peito("2026-12-07").planejado).toEqual({ diretas: 2, indiretas: 0, total: 2 });
    expect(peito("2026-12-14").planejado).toEqual({ diretas: 3, indiretas: 0, total: 3 });
    expect(r.semanas.filter((x) => x.deload)).toHaveLength(1);
  });

  it("planejado null antes da semana em que o ciclo começa", () => {
    expect(peito("2026-11-23").planejado).toBeNull();
    expect(peito("2026-11-30").planejado).not.toBeNull();
  });

  it("cada semana tem todos os músculos, na ordem de MUSCULOS", () => {
    const ordem = r.semanas[0]!.musculos.map((m) => m.musculo);
    expect(r.semanas.every((s) => s.musculos.map((m) => m.musculo).join() === ordem.join())).toBe(true);
    expect(r.semanas[0]!.musculos[0]).toHaveProperty("nome");
  });
});
