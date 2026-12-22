import { describe, expect, it } from "vitest";
import { item, opcao, serie } from "./fixtures";
import { decidirAbertura, ehConflitoSessaoAberta, faltamNaSessao } from "./sessoes";

const aberta = { id: 5, treinoId: 2, treinoNome: "Superior A", data: "2026-12-15", series: 3, observacao: null };

describe("decidirAbertura", () => {
  it("abre uma nova sem sessão aberta", () => {
    expect(decidirAbertura(null, 2, "2026-12-15")).toEqual({ tipo: "nova" });
  });

  it("reaproveita a aberta do mesmo treino e de hoje", () => {
    expect(decidirAbertura(aberta, 2, "2026-12-15")).toEqual({ tipo: "reaproveitar", sessao: aberta });
  });

  it("dá conflito com a aberta de outro treino", () => {
    expect(decidirAbertura(aberta, 3, "2026-12-15").tipo).toBe("conflito");
  });

  it("dá conflito com a aberta do mesmo treino de outro dia", () => {
    expect(decidirAbertura(aberta, 2, "2026-12-16").tipo).toBe("conflito");
  });
});

describe("ehConflitoSessaoAberta", () => {
  it("reconhece o erro do índice, inclusive embrulhado", () => {
    const d1 = new Error("D1_ERROR: UNIQUE constraint failed: sessao.usuario_id: SQLITE_CONSTRAINT");
    expect(ehConflitoSessaoAberta(d1)).toBe(true);
    expect(ehConflitoSessaoAberta(new Error("Failed query", { cause: d1 }))).toBe(true);
  });

  it("não confunde com outros erros", () => {
    expect(ehConflitoSessaoAberta(new Error("UNIQUE constraint failed: index 'serie_unq'"))).toBe(false);
    expect(ehConflitoSessaoAberta("texto")).toBe(false);
  });
});

describe("faltamNaSessao", () => {
  it("conta os dois lados quando a variação registrada é por lado", () => {
    const itens = [item({ id: 1, series: 3 }), item({ id: 2, series: 2 })];
    const opcoes = [
      opcao({ itemId: 1, exercicioId: 10, porLado: true }),
      opcao({ itemId: 2, exercicioId: 20, padrao: true }),
      opcao({ itemId: 2, exercicioId: 21, padrao: false, porLado: true }),
    ];
    const series = [
      serie({ itemId: 1, exercicioId: 10, numero: 1, lado: "E" }),
      serie({ itemId: 1, exercicioId: 10, numero: 1, lado: "D" }),
      serie({ itemId: 2, exercicioId: 21, numero: 1, lado: "E" }),
    ];
    // item 1: 6 - 2 = 4; item 2 com a variação por lado: 4 - 1 = 3.
    expect(faltamNaSessao(itens, opcoes, series, false)).toBe(7);
  });

  it("conta os dois lados quando a série é de uma alternativa por lado", () => {
    const itens = [item({ id: 1, series: 2 })];
    const opcoes = [opcao({ itemId: 1, exercicioId: 10 }), opcao({ itemId: 1, exercicioId: 30, padrao: false, porLado: true })];
    const series = [serie({ itemId: 1, exercicioId: 30, numero: 1, lado: "E" })];
    expect(faltamNaSessao(itens, opcoes, series, false)).toBe(3);
  });

  it("sem registro, usa a opção padrão", () => {
    expect(faltamNaSessao([item({ series: 3 })], [opcao({ porLado: true })], [], false)).toBe(6);
  });

  it("na semana de deload, conta a meta reduzida (metade, para cima), nos dois lados", () => {
    const itens = [item({ id: 1, series: 3 }), item({ id: 2, series: 2 })];
    const opcoes = [opcao({ itemId: 1, exercicioId: 10, porLado: true }), opcao({ itemId: 2, exercicioId: 20 })];
    const series = [serie({ itemId: 1, exercicioId: 10, numero: 1, lado: "E" })];
    // item 1: 2 séries × 2 lados - 1 = 3; item 2: 1 série = 1.
    expect(faltamNaSessao(itens, opcoes, series, true)).toBe(4);
    // Uma série além da meta reduzida não diminui a conta.
    const alem = [serie({ itemId: 2, exercicioId: 20, numero: 2 })];
    expect(faltamNaSessao([item({ id: 2, series: 2 })], opcoes, alem, true)).toBe(1);
  });
});
