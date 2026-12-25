import { describe, expect, it } from "vitest";
import { extrasDisponiveis, type ItemComMeta, META_EXTRA_PADRAO, metaDoExtra } from "./extras";

const item = (p: Partial<ItemComMeta>): ItemComMeta => ({
  treinoId: 1,
  opcoes: [],
  series: 3,
  repsMin: 6,
  repsMax: 10,
  rirMin: 1,
  rirMax: 2,
  descansoMinSeg: 180,
  descansoMaxSeg: 180,
  ...p,
});
const biceps = (exercicioId: number) => ({ exercicioId, direto: ["biceps" as const] });
const peito = (exercicioId: number) => ({ exercicioId, direto: ["peito" as const] });

describe("metaDoExtra", () => {
  it("copia a meta do item que tem o exercício, com preferência pelo treino da sessão", () => {
    const itens = [
      item({ treinoId: 1, opcoes: [biceps(10)], series: 2 }),
      item({ treinoId: 2, opcoes: [biceps(11), biceps(10)], series: 4 }),
    ];
    expect(metaDoExtra(biceps(10), itens, 2).series).toBe(4);
    expect(metaDoExtra(biceps(10), itens, 1).series).toBe(2);
    expect(metaDoExtra(biceps(10), itens, 9).series).toBe(2);
  });

  it("o próprio exercício em outro treino vem antes de um do mesmo músculo neste", () => {
    const itens = [item({ treinoId: 1, opcoes: [biceps(11)], series: 2 }), item({ treinoId: 2, opcoes: [biceps(10)], series: 4 })];
    expect(metaDoExtra(biceps(10), itens, 1).series).toBe(4);
  });

  it("sem o exercício no plano, usa um item com músculo direto em comum", () => {
    const itens = [
      item({ treinoId: 1, opcoes: [peito(1)], series: 5 }),
      item({ treinoId: 1, opcoes: [biceps(2)], series: 2 }),
      item({ treinoId: 2, opcoes: [biceps(3)], series: 4 }),
    ];
    expect(metaDoExtra(biceps(10), itens, 2).series).toBe(4);
    expect(metaDoExtra(biceps(10), itens, 3).series).toBe(2);
  });

  it("sem nada em comum, usa a meta padrão, e devolve só a meta", () => {
    expect(metaDoExtra(biceps(10), [item({ opcoes: [peito(1)] })], 1)).toEqual(META_EXTRA_PADRAO);
    expect(Object.keys(metaDoExtra(peito(1), [item({ opcoes: [peito(1)] })], 1)).sort()).toEqual(
      Object.keys(META_EXTRA_PADRAO).sort(),
    );
  });
});

describe("extrasDisponiveis", () => {
  const catalogo = [10, 11, 12, 13].map((exercicioId) => ({ exercicioId }));

  it("tira a opção padrão dos itens sem séries, inclusive a dos extras", () => {
    expect(extrasDisponiveis(catalogo, [{ padrao: 10, registrados: [] }, { padrao: 13, registrados: [] }])).toEqual([
      { exercicioId: 11 },
      { exercicioId: 12 },
    ]);
  });

  it("num item com séries, vale o exercício registrado: a opção padrão fica livre", () => {
    expect(extrasDisponiveis(catalogo, [{ padrao: 10, registrados: [11, 11] }]).map((e) => e.exercicioId)).toEqual([10, 12, 13]);
  });
});
