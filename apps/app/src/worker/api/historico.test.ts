import { describe, expect, it } from "vitest";
import { serie } from "./fixtures";
import { lerExercicios, montarHistorico } from "./historico";
import type { LinhaHistorico } from "./linhas";

type Sessao = { sessaoId: number; data: string; aberta?: boolean; treinoNome?: string; observacao?: string | null; criadoEm?: string };
type Exercicio = Pick<LinhaHistorico, "exercicioId" | "nome" | "nomeCurto" | "tipoCarga"> & { itemId?: number };

const livre: Exercicio = { exercicioId: 10, nome: "Agachamento livre", nomeCurto: "Livre", tipoCarga: "normal" };
const hack: Exercicio = { exercicioId: 11, nome: "Agachamento no hack", nomeCurto: "Hack", tipoCarga: "normal" };

/** Linhas de uma sessão de um exercício, uma série por carga (reps 10, RIR 2). */
function linhas(s: Sessao, ex: Exercicio, cargas: number[], lado: "E" | "D" | null = null): LinhaHistorico[] {
  return cargas.map((carga, i) => ({
    ...serie({ sessaoId: s.sessaoId, exercicioId: ex.exercicioId, itemId: ex.itemId ?? 1, numero: i + 1, lado, carga }),
    data: s.data,
    criadoEm: s.criadoEm ?? `${s.data} 21:00:00`,
    finalizadaEm: s.aberta ? null : `${s.data} 22:00:00`,
    observacao: s.observacao ?? null,
    treinoNome: s.treinoNome ?? "Inferior A",
    nome: ex.nome,
    nomeCurto: ex.nomeCurto,
    tipoCarga: ex.tipoCarga,
  }));
}

describe("montarHistorico", () => {
  describe("semana de deload", () => {
    // Deload na semana de 14/12.
    const deloads = new Set(["2026-12-14"]);
    const r = montarHistorico(
      [
        ...linhas({ sessaoId: 1, data: "2026-12-07" }, livre, [60, 60, 60]),
        ...linhas({ sessaoId: 2, data: "2026-12-16" }, livre, [55]),
        ...linhas({ sessaoId: 3, data: "2026-12-21" }, livre, [62.5, 62.5, 62.5]),
      ],
      deloads,
    );

    it("o subiu ignora a sessão de deload e compara com a anterior a ela", () => {
      expect(r.map((e) => e.sessaoId)).toEqual([3, 2, 1]);
      expect(r[0]).toMatchObject({ subiu: true, cargaAnterior: 60, deload: false });
    });

    it("a sessão de deload tem o selo e não tem subiu", () => {
      expect(r[1]).toMatchObject({ deload: true, subiu: false, cargaAnterior: null, carga: 55 });
      expect(r[2]).toMatchObject({ deload: false });
    });

    it("sem a regra, a sessão de deload serviria de anterior", () => {
      const sem = montarHistorico([
        ...linhas({ sessaoId: 2, data: "2026-12-16" }, livre, [70]),
        ...linhas({ sessaoId: 3, data: "2026-12-21" }, livre, [62.5]),
      ]);
      expect(sem[0]).toMatchObject({ subiu: false, cargaAnterior: 70 });
      const com = montarHistorico(
        [...linhas({ sessaoId: 2, data: "2026-12-16" }, livre, [70]), ...linhas({ sessaoId: 3, data: "2026-12-21" }, livre, [62.5])],
        deloads,
      );
      expect(com[0]).toMatchObject({ subiu: false, cargaAnterior: null });
    });
  });

  it("agrupa por sessão e exercício, da mais recente para a mais antiga", () => {
    const r = montarHistorico([
      ...linhas({ sessaoId: 1, data: "2026-12-07" }, livre, [60, 60]),
      ...linhas({ sessaoId: 2, data: "2026-12-14", observacao: "Dormi mal." }, livre, [62.5, 62.5, 62.5]),
      ...linhas({ sessaoId: 2, data: "2026-12-14" }, hack, [100]),
    ]);
    expect(r.map((e) => [e.sessaoId, e.exercicioId])).toEqual([
      [2, 10],
      [2, 11],
      [1, 10],
    ]);
    expect(r[0]).toMatchObject({ nomeCurto: "Livre", carga: 62.5, observacao: "Dormi mal.", treinoNome: "Inferior A" });
    expect(r[0]!.series).toHaveLength(3);
  });

  it("no mesmo dia desempata por criado_em e depois por id", () => {
    const r = montarHistorico([
      ...linhas({ sessaoId: 3, data: "2026-12-14", criadoEm: "2026-12-14 10:00:00" }, livre, [60]),
      ...linhas({ sessaoId: 4, data: "2026-12-14", criadoEm: "2026-12-14 20:00:00" }, livre, [60]),
      ...linhas({ sessaoId: 5, data: "2026-12-14", criadoEm: "2026-12-14 10:00:00" }, livre, [60]),
    ]);
    expect(r.map((e) => e.sessaoId)).toEqual([4, 5, 3]);
  });

  it("ordena as séries por número e lado, E antes de D", () => {
    const s = { sessaoId: 1, data: "2026-12-14" };
    const bulgaro: Exercicio = { exercicioId: 30, nome: "Búlgaro", nomeCurto: null, tipoCarga: "normal" };
    const r = montarHistorico([...linhas(s, bulgaro, [20, 20], "D"), ...linhas(s, bulgaro, [20, 20], "E")]);
    expect(r[0]!.series.map((x) => `${x.numero}${x.lado}`)).toEqual(["1E", "1D", "2E", "2D"]);
    expect(r[0]!.nomeCurto).toBe("Búlgaro");
  });

  it("subiu compara por variação: o hack não compara com o livre", () => {
    const r = montarHistorico([
      ...linhas({ sessaoId: 1, data: "2026-12-07" }, livre, [60, 60]),
      ...linhas({ sessaoId: 2, data: "2026-12-10" }, hack, [40, 40]),
      ...linhas({ sessaoId: 3, data: "2026-12-14" }, livre, [62.5, 62.5]),
      ...linhas({ sessaoId: 4, data: "2026-12-17" }, hack, [40, 40]),
    ]);
    const por = (id: number) => r.find((e) => e.sessaoId === id)!;
    expect(por(3)).toMatchObject({ subiu: true, cargaAnterior: 60 });
    expect(por(4)).toMatchObject({ subiu: false, cargaAnterior: 40 });
    expect(por(1)).toMatchObject({ subiu: false, cargaAnterior: null });
    expect(por(2)).toMatchObject({ subiu: false, cargaAnterior: null });
  });

  it("a carga da sessão é a menor: uma série mais leve não conta como subida", () => {
    const r = montarHistorico([
      ...linhas({ sessaoId: 1, data: "2026-12-07" }, livre, [60, 60]),
      ...linhas({ sessaoId: 2, data: "2026-12-14" }, livre, [62.5, 57.5]),
    ]);
    expect(r[0]).toMatchObject({ carga: 57.5, subiu: false });
  });

  it("a sessão aberta vem no topo, em andamento, e não serve de anterior", () => {
    const r = montarHistorico([
      ...linhas({ sessaoId: 1, data: "2026-12-07" }, livre, [60]),
      ...linhas({ sessaoId: 2, data: "2026-12-14" }, livre, [62.5]),
      // Aberta e com data anterior à da última finalizada: ainda assim vem primeiro.
      ...linhas({ sessaoId: 3, data: "2026-12-13", aberta: true }, livre, [80]),
    ]);
    expect(r.map((e) => [e.sessaoId, e.emAndamento])).toEqual([
      [3, true],
      [2, false],
      [1, false],
    ]);
    expect(r[0]).toMatchObject({ subiu: false, cargaAnterior: null });
    expect(r[1]).toMatchObject({ subiu: true, cargaAnterior: 60 });
  });

  it("a mesa flexora junta as sessões do Inferior A e do Inferior B", () => {
    const mesa: Exercicio = { exercicioId: 20, nome: "Mesa flexora sentada", nomeCurto: null, tipoCarga: "normal" };
    const r = montarHistorico([
      ...linhas({ sessaoId: 1, data: "2026-12-14", treinoNome: "Inferior A" }, { ...mesa, itemId: 41 }, [35, 35]),
      ...linhas({ sessaoId: 2, data: "2026-12-19", treinoNome: "Inferior B" }, { ...mesa, itemId: 42 }, [37.5, 37.5, 37.5]),
    ]);
    expect(r.map((e) => e.treinoNome)).toEqual(["Inferior B", "Inferior A"]);
    expect(r[0]).toMatchObject({ subiu: true, cargaAnterior: 35 });
  });

  it("carga corporal: sair do corpo para 2 kg extra é subir", () => {
    const elevacao: Exercicio = { exercicioId: 40, nome: "Elevação de pernas", nomeCurto: null, tipoCarga: "corporal" };
    const r = montarHistorico([
      ...linhas({ sessaoId: 1, data: "2026-12-07" }, elevacao, [0, 0]),
      ...linhas({ sessaoId: 2, data: "2026-12-14" }, elevacao, [2, 2]),
    ]);
    expect(r[0]).toMatchObject({ carga: 2, subiu: true, cargaAnterior: 0 });
  });

  it("carga assistida: subir é diminuir a assistência", () => {
    const barra: Exercicio = { exercicioId: 50, nome: "Barra fixa no graviton", nomeCurto: null, tipoCarga: "assistida" };
    const r = montarHistorico([
      ...linhas({ sessaoId: 1, data: "2026-12-01" }, barra, [20, 20]),
      ...linhas({ sessaoId: 2, data: "2026-12-07" }, barra, [15, 15]),
      ...linhas({ sessaoId: 3, data: "2026-12-14" }, barra, [15, 20]),
    ]);
    // Na assistida a carga da sessão é a maior assistência.
    expect(r.map((e) => [e.sessaoId, e.carga, e.subiu])).toEqual([
      [3, 20, false],
      [2, 15, true],
      [1, 20, false],
    ]);
  });

  it("sem linhas, lista vazia", () => {
    expect(montarHistorico([])).toEqual([]);
  });
});

describe("lerExercicios", () => {
  it("aceita ids inteiros positivos e remove repetidos", () => {
    expect(lerExercicios("10,11")).toEqual({ ok: true, ids: [10, 11] });
    expect(lerExercicios(" 10 , 10 ")).toEqual({ ok: true, ids: [10] });
  });

  it.each([undefined, "", " , "])("recusa vazio (%s)", (texto) => {
    expect(lerExercicios(texto)).toEqual({ ok: false, erro: "Informe os exercícios em ?exercicios=10,11." });
  });

  it.each(["0", "-1", "1.5", "abc", "10,", "10,,11", "01"])("recusa id inválido (%s)", (texto) => {
    expect(lerExercicios(texto)).toEqual({ ok: false, erro: "Os ids de exercício devem ser inteiros maiores que 0." });
  });

  it("aceita 10 e recusa 11 exercícios", () => {
    const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1).join(",");
    expect(lerExercicios(ids(10)).ok).toBe(true);
    expect(lerExercicios(ids(11))).toEqual({ ok: false, erro: "No máximo 10 exercícios por vez." });
  });
});
