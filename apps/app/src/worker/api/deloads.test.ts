import { describe, expect, it } from "vitest";
import { ehConflitoDeload, fimSemanasCompletas, lerSemanaDeload, montarDeloadHoje } from "./deloads";

// Sábado; a semana atual começa em 14/12 e a próxima em 21/12.
const HOJE = "2026-12-19";

describe("lerSemanaDeload", () => {
  it("aceita a semana atual e a próxima", () => {
    expect(lerSemanaDeload("2026-12-14", HOJE)).toEqual({ ok: true, semana: "2026-12-14" });
    expect(lerSemanaDeload("2026-12-21", HOJE)).toEqual({ ok: true, semana: "2026-12-21" });
  });

  it.each([
    [undefined, /semanaInicio/],
    [20261214, /semanaInicio/],
    ["14/12/2026", /AAAA-MM-DD/],
    ["2026-12-16", /segunda-feira/],
    ["2026-12-07", /já passou/],
    ["2026-12-28", /atual ou a próxima/],
  ])("recusa %s em português", (valor, erro) => {
    const r = lerSemanaDeload(valor, HOJE);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro).toMatch(erro);
  });
});

describe("ehConflitoDeload", () => {
  it("reconhece o erro do índice único, também dentro de cause", () => {
    const d1 = new Error("D1_ERROR: UNIQUE constraint failed: deload.usuario_id, deload.semana_inicio: SQLITE_CONSTRAINT");
    expect(ehConflitoDeload(d1)).toBe(true);
    expect(ehConflitoDeload(new Error("Failed query", { cause: d1 }))).toBe(true);
    expect(ehConflitoDeload(new Error("UNIQUE constraint failed: serie.sessao_id"))).toBe(false);
  });
});

describe("montarDeloadHoje", () => {
  const base = { hoje: HOJE, cicloInicio: "2026-10-26", datasFinalizadas: [], seriesFinalizadas: [], seriesNaSemana: true };

  it("o domingo passado fecha as semanas completas", () => {
    expect(fimSemanasCompletas(HOJE)).toBe("2026-12-13");
    expect(fimSemanasCompletas("2026-12-14")).toBe("2026-12-13");
  });

  it("diz se a semana atual ou a próxima é de deload", () => {
    expect(montarDeloadHoje({ ...base, deloads: new Set(["2026-12-14"]) })).toEqual({
      semanaAtual: true,
      proximaSemana: false,
      seriesNaSemana: true,
      aviso: null,
    });
    expect(montarDeloadHoje({ ...base, deloads: new Set(["2026-12-21"]) })).toMatchObject({
      semanaAtual: false,
      proximaSemana: true,
    });
  });

  it("devolve o aviso por tempo com o texto", () => {
    const datas = ["2026-11-04", "2026-11-11", "2026-11-18", "2026-11-25", "2026-12-02", "2026-12-09"];
    expect(montarDeloadHoje({ ...base, deloads: new Set(), datasFinalizadas: datas }).aviso).toEqual({
      tipo: "considere",
      texto: "Considere uma semana de deload",
    });
  });
});
