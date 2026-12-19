import { describe, expect, it } from "vitest";
import type { DeloadHoje } from "../worker/api/tipos";
import { ANOTACAO_VOLUME_DELOAD, ROTULO_DELOAD, anotacaoVolume, linhaDeload, rotuloDeload } from "./estado-deload";

// Sábado; a semana atual começa em 14/12 e a próxima em 21/12.
const data = "2026-12-19";
const deload = (p: Partial<DeloadHoje> = {}): DeloadHoje => ({
  semanaAtual: false,
  proximaSemana: false,
  seriesNaSemana: false,
  aviso: null,
  ...p,
});
const hora = { tipo: "hora" as const, texto: "Hora do deload" };

describe("linhaDeload", () => {
  it("sem aviso e sem deload marcado não mostra nada", () => {
    expect(linhaDeload({ data, deload: deload() })).toBeNull();
  });

  it("com aviso, oferece fazer nesta semana", () => {
    expect(linhaDeload({ data, deload: deload({ aviso: hora }) })).toEqual({
      texto: "Hora do deload",
      acoes: [{ rotulo: "Fazer deload nesta semana", metodo: "POST", semana: "2026-12-14" }],
    });
  });

  it("com séries já registradas na semana, oferece também a próxima", () => {
    expect(linhaDeload({ data, deload: deload({ aviso: hora, seriesNaSemana: true }) })?.acoes).toEqual([
      { rotulo: "Fazer deload nesta semana", metodo: "POST", semana: "2026-12-14" },
      { rotulo: "Na próxima semana", metodo: "POST", semana: "2026-12-21" },
    ]);
  });

  it("na semana de deload, troca o aviso pelo estado e oferece desfazer", () => {
    expect(linhaDeload({ data, deload: deload({ semanaAtual: true }) })).toEqual({
      texto: "Semana de deload: metade das séries",
      acoes: [{ rotulo: "Desfazer", metodo: "DELETE", semana: "2026-12-14" }],
    });
  });

  it("com a próxima semana marcada, diz isso e oferece desfazer", () => {
    expect(linhaDeload({ data, deload: deload({ proximaSemana: true }) })).toEqual({
      texto: "Deload na próxima semana",
      acoes: [{ rotulo: "Desfazer", metodo: "DELETE", semana: "2026-12-21" }],
    });
  });

  it("com as duas marcadas, desfaz cada uma", () => {
    expect(linhaDeload({ data, deload: deload({ semanaAtual: true, proximaSemana: true }) })).toEqual({
      texto: "Semana de deload: metade das séries. A próxima também.",
      acoes: [
        { rotulo: "Desfazer", metodo: "DELETE", semana: "2026-12-14" },
        { rotulo: "Desfazer a próxima", metodo: "DELETE", semana: "2026-12-21" },
      ],
    });
  });
});

describe("rótulos", () => {
  it("Deload só na semana de deload", () => {
    expect(rotuloDeload(true)).toBe(ROTULO_DELOAD);
    expect(ROTULO_DELOAD).toBe("Deload");
    expect(rotuloDeload(false)).toBeNull();
  });

  it("anota o volume da semana de deload", () => {
    expect(anotacaoVolume({ deload: true })).toBe(ANOTACAO_VOLUME_DELOAD);
    expect(ANOTACAO_VOLUME_DELOAD).toMatch(/semana de deload/);
    expect(anotacaoVolume({ deload: false })).toBeNull();
  });
});
