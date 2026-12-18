import { describe, expect, it } from "vitest";
import {
  dataCurtaSemana,
  dataPorExtenso,
  formatarCarga,
  formatarNumero,
  quandoFoiFeito,
  rotuloCurtoTreino,
  rotuloDiaSessao,
} from "./formatar";

describe("dataPorExtenso", () => {
  it.each([
    ["2026-12-15", "Terça, 15 de dezembro"],
    ["2026-12-17", "Quinta, 17 de dezembro"],
    ["2027-01-01", "Sexta, 1 de janeiro"],
    ["2026-03-01", "Domingo, 1 de março"],
  ])("%s → %s", (data, texto) => {
    expect(dataPorExtenso(data)).toBe(texto);
  });
});

describe("formatarNumero e formatarCarga", () => {
  it("usa vírgula decimal e corta zeros", () => {
    expect(formatarNumero(62.5)).toBe("62,5");
    expect(formatarNumero(60)).toBe("60");
    expect(formatarNumero(12.25)).toBe("12,25");
  });

  it.each<[number, Parameters<typeof formatarCarga>[1], string]>([
    [62.5, "normal", "62,5 kg"],
    [0, "normal", "0 kg"],
    [0, "corporal", "corpo"],
    [5, "corporal", "corpo + 5 kg"],
    [20, "assistida", "assist. 20 kg"],
  ])("%d (%s) → %s", (carga, tipo, texto) => {
    expect(formatarCarga(carga, tipo)).toBe(texto);
  });
});

describe("rotuloCurtoTreino", () => {
  it.each([
    ["Inferior A", "Inf A"],
    ["Superior B", "Sup B"],
    ["Full", "Full"],
  ])("%s → %s", (nome, rotulo) => {
    expect(rotuloCurtoTreino(nome)).toBe(rotulo);
  });
});

describe("rotuloDiaSessao", () => {
  const hoje = "2026-12-17";
  it("sem rótulo para hoje", () => expect(rotuloDiaSessao(hoje, hoje)).toBeNull());
  it("ontem", () => expect(rotuloDiaSessao("2026-12-16", hoje)).toBe("de ontem"));
  it("dia da semana até 6 dias atrás", () => expect(rotuloDiaSessao("2026-12-14", hoje)).toBe("de segunda"));
  it("data curta depois disso", () => expect(rotuloDiaSessao("2026-12-03", hoje)).toBe("de 3 de dez"));
});

describe("quandoFoiFeito", () => {
  const hoje = "2026-12-17";
  it.each<[string | null, string]>([
    [null, "ainda não feito"],
    ["2026-12-17", "feito hoje"],
    ["2026-12-16", "feito ontem"],
    ["2026-12-12", "feito sábado"],
    ["2026-11-30", "feito em 30 de nov"],
  ])("%s → %s", (data, texto) => {
    expect(quandoFoiFeito(data, hoje)).toBe(texto);
  });
});

describe("dataCurtaSemana", () => {
  it("dia da semana abreviado, dia e mês curto", () => {
    expect(dataCurtaSemana("2026-12-14")).toBe("Seg, 14 dez");
    expect(dataCurtaSemana("2026-12-19")).toBe("Sáb, 19 dez");
    expect(dataCurtaSemana("2027-03-07")).toBe("Dom, 7 mar");
  });
});
