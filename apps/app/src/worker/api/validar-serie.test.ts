import { describe, expect, it } from "vitest";
import { item, opcao, serie, sessao } from "./fixtures";
import { type EntradaSerie, lerEntradaSerie, validarSerie } from "./validar-serie";

const entrada = (p: Partial<EntradaSerie> = {}): EntradaSerie => ({
  itemId: 1,
  exercicioId: 10,
  numero: 1,
  lado: null,
  carga: 60,
  reps: 10,
  rir: 2,
  ...p,
});

describe("lerEntradaSerie", () => {
  it("aceita uma série válida e trata lado ausente como nulo", () => {
    const { lado: _, ...semLado } = entrada();
    expect(lerEntradaSerie(semLado)).toEqual({ ok: true, entrada: entrada() });
    expect(lerEntradaSerie(entrada({ carga: 0, reps: 0, rir: 0 })).ok).toBe(true);
  });

  it.each<[string, unknown]>([
    ["corpo nulo", null],
    ["itemId ausente", { ...entrada(), itemId: undefined }],
    ["numero zero", { ...entrada(), numero: 0 }],
    ["numero fracionário", { ...entrada(), numero: 1.5 }],
    ["lado inválido", { ...entrada(), lado: "X" }],
    ["carga em texto", { ...entrada(), carga: "60" }],
    ["carga negativa", { ...entrada(), carga: -2.5 }],
    ["reps negativas", { ...entrada(), reps: -1 }],
    ["reps fracionárias", { ...entrada(), reps: 8.5 }],
    ["rir negativo", { ...entrada(), rir: -1 }],
    ["rir em texto", { ...entrada(), rir: "2" }],
  ])("recusa %s", (_, corpo) => {
    const r = lerEntradaSerie(corpo);
    expect(r.ok).toBe(false);
  });

  it("explica a carga negativa em português", () => {
    expect(lerEntradaSerie({ ...entrada(), carga: -1 })).toEqual({ ok: false, erro: "A carga não pode ser negativa." });
  });
});

describe("validarSerie", () => {
  const ctx = (p: Partial<Parameters<typeof validarSerie>[1]> = {}) => ({
    sessao: sessao(),
    item: item(),
    opcoes: [opcao(), opcao({ exercicioId: 11, nome: "Hack", padrao: false })],
    seriesDoItem: [],
    ...p,
  });
  const bulgaro = [opcao({ exercicioId: 50, porLado: true })];

  it("aceita uma série válida", () => {
    expect(validarSerie(entrada(), ctx())).toBeNull();
  });

  it.each<[string, EntradaSerie, Partial<Parameters<typeof validarSerie>[1]>]>([
    ["sessão finalizada", entrada(), { sessao: sessao({ finalizadaEm: "2026-12-14 22:00:00" }) }],
    ["item inexistente", entrada(), { item: null }],
    ["item de outro treino", entrada(), { item: item({ treinoId: 2 }) }],
    ["exercício que não é opção do item", entrada({ exercicioId: 99 }), {}],
    ["numero acima das séries", entrada({ numero: 4 }), {}],
    ["lado nulo em exercício por lado", entrada({ exercicioId: 50 }), { opcoes: bulgaro }],
    ["lado preenchido em exercício que não é por lado", entrada({ lado: "E" }), {}],
  ])("responde 400 para %s", (_, e, c) => {
    expect(validarSerie(e, ctx(c))?.status).toBe(400);
  });

  it("aceita E e D num exercício por lado", () => {
    expect(validarSerie(entrada({ exercicioId: 50, lado: "E" }), ctx({ opcoes: bulgaro }))).toBeNull();
    expect(validarSerie(entrada({ exercicioId: 50, lado: "D", numero: 3 }), ctx({ opcoes: bulgaro }))).toBeNull();
  });

  it("responde 409 se o item já tem séries de outra variação nesta sessão", () => {
    const r = validarSerie(entrada({ numero: 2 }), ctx({ seriesDoItem: [serie({ exercicioId: 11, numero: 1 })] }));
    expect(r).toEqual({ status: 409, erro: "Este item já tem séries com outra variação nesta sessão." });
  });

  it("deixa corrigir a variação da própria vaga", () => {
    expect(validarSerie(entrada({ numero: 1 }), ctx({ seriesDoItem: [serie({ exercicioId: 11, numero: 1 })] }))).toBeNull();
  });
});
