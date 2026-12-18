import { describe, expect, it } from "vitest";
import { dataLocal, diaDaSemana, segundaDaSemana, somarDias } from "./datas";

describe("dataLocal", () => {
  it("às 23h30 de segunda em Fortaleza ainda é segunda, mesmo sendo terça em UTC", () => {
    const hoje = dataLocal(new Date("2026-12-15T02:30:00Z"));
    expect(hoje).toBe("2026-12-14");
    expect(diaDaSemana(hoje)).toBe(1);
  });

  it("vira o dia à meia-noite de Fortaleza (03h UTC)", () => {
    expect(dataLocal(new Date("2026-12-15T02:59:59Z"))).toBe("2026-12-14");
    expect(dataLocal(new Date("2026-12-15T03:00:00Z"))).toBe("2026-12-15");
  });

  it("respeita a virada de mês", () => {
    expect(dataLocal(new Date("2026-12-01T02:30:00Z"))).toBe("2026-11-30");
    expect(dataLocal(new Date("2027-03-01T02:30:00Z"))).toBe("2027-02-28");
    expect(dataLocal(new Date("2027-03-01T03:00:00Z"))).toBe("2027-03-01");
  });

  it("respeita a virada de ano", () => {
    expect(dataLocal(new Date("2027-01-01T02:30:00Z"))).toBe("2026-12-31");
    expect(dataLocal(new Date("2027-01-01T03:00:00Z"))).toBe("2027-01-01");
  });

  it("aceita outro fuso", () => {
    expect(dataLocal(new Date("2026-12-15T02:30:00Z"), "UTC")).toBe("2026-12-15");
  });
});

describe("diaDaSemana", () => {
  it.each([
    ["2026-12-13", 0],
    ["2026-12-14", 1],
    ["2026-12-15", 2],
    ["2026-12-18", 5],
    ["2026-12-19", 6],
    ["2027-01-01", 5],
    ["2028-02-29", 2],
  ])("%s é %i", (data, dia) => {
    expect(diaDaSemana(data)).toBe(dia);
  });

  it("recusa data inválida", () => {
    expect(() => diaDaSemana("amanhã")).toThrow();
  });
});

describe("somarDias e segundaDaSemana", () => {
  it("soma dias atravessando mês e ano", () => {
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(somarDias("2027-03-01", -1)).toBe("2027-02-28");
  });

  it.each([
    ["2026-12-14", "2026-12-14"],
    ["2026-12-17", "2026-12-14"],
    ["2026-12-20", "2026-12-14"],
    ["2026-12-21", "2026-12-21"],
    ["2027-01-01", "2026-12-28"],
  ])("a semana de %s começa em %s", (data, segunda) => {
    expect(segundaDaSemana(data)).toBe(segunda);
  });
});
