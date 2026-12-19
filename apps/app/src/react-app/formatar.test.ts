import { describe, expect, it } from "vitest";
import {
  textoSeries,
  dataCurtaSemana,
  dataPorExtenso,
  formatarCarga,
  formatarDistancia,
  formatarDuracao,
  formatarNumero,
  formatarRitmo,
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

describe("formatação de atividades", () => {
  it.each([
    [5.2, "5,2 km"],
    [10, "10 km"],
    [21.1, "21,1 km"],
    [0.75, "0,75 km"],
  ])("distância %s → %s", (km, texto) => {
    expect(formatarDistancia(km)).toBe(texto);
  });

  it.each([
    [28, "28 min"],
    [59, "59 min"],
    [60, "1 h"],
    [65, "1 h 05 min"],
    [90, "1 h 30 min"],
    [600, "10 h"],
  ])("duração %s → %s", (min, texto) => {
    expect(formatarDuracao(min)).toBe(texto);
  });

  it.each([
    [323, "5:23/km"],
    [300, "5:00/km"],
    [65, "1:05/km"],
    [605, "10:05/km"],
  ])("ritmo %s → %s", (seg, texto) => {
    expect(formatarRitmo(seg)).toBe(texto);
  });
});

describe("textoSeries", () => {
  it("singular com 1 (a meta reduzida do deload chega a 1)", () => {
    expect(textoSeries(1)).toBe("1 série");
    expect(textoSeries(2)).toBe("2 séries");
  });
});
