import { describe, expect, it } from "vitest";
import {
  chipsHistorico,
  filtrarHistorico,
  filtroInicial,
  linhasHistorico,
  mostrarVariacao,
  nomeDoItem,
  seloHistorico,
  textoData,
} from "./estado-historico";
import { entradaTela, feita, itemTela, opcaoTela } from "./fixtures-tela";

const livre = opcaoTela({ exercicioId: 10, nome: "Agachamento livre", nomeCurto: "Livre" });
const hack = opcaoTela({ exercicioId: 11, nome: "Agachamento no hack", nomeCurto: "Hack", padrao: false });
const agachamento = itemTela({ opcoes: [livre, hack] });
const supino = itemTela();

describe("filtro e chips", () => {
  it("chips só com mais de uma variação", () => {
    expect(chipsHistorico(agachamento)).toEqual([
      { rotulo: "Todas", filtro: "todas" },
      { rotulo: "Livre", filtro: 10 },
      { rotulo: "Hack", filtro: 11 },
    ]);
    expect(chipsHistorico(supino)).toBeNull();
  });

  it("abre na variação do Registro", () => {
    expect(filtroInicial(agachamento, 11)).toBe(11);
    expect(filtroInicial(agachamento, 99)).toBe("todas");
    expect(filtroInicial(supino, 10)).toBe("todas");
  });

  it("filtra por variação", () => {
    const entradas = [entradaTela({ sessaoId: 2, exercicioId: 11 }), entradaTela({ sessaoId: 1, exercicioId: 10 })];
    expect(filtrarHistorico(entradas, "todas")).toHaveLength(2);
    expect(filtrarHistorico(entradas, 11).map((e) => e.sessaoId)).toEqual([2]);
  });

  it("mostra a variação só no Todas de um item com variações", () => {
    expect(mostrarVariacao(agachamento, "todas")).toBe(true);
    expect(mostrarVariacao(agachamento, 10)).toBe(false);
    expect(mostrarVariacao(supino, "todas")).toBe(false);
  });

  it("nome do item junta as variações", () => {
    expect(nomeDoItem(agachamento)).toBe("Agachamento livre ou Agachamento no hack");
  });
});

describe("textos de cada sessão", () => {
  it("data curta", () => {
    expect(textoData(entradaTela({ data: "2026-12-14" }))).toBe("Seg, 14 dez");
  });

  it("selo", () => {
    expect(seloHistorico(entradaTela())).toBeNull();
    expect(seloHistorico(entradaTela({ emAndamento: true, subiu: false }))).toEqual({
      texto: "Em andamento",
      direcao: null,
    });
    expect(seloHistorico(entradaTela({ deload: true }))).toEqual({ texto: "Deload", direcao: null });
    // A sessão aberta numa semana de deload mostra primeiro que está em andamento.
    expect(seloHistorico(entradaTela({ deload: true, emAndamento: true }))?.texto).toBe("Em andamento");
    expect(seloHistorico(entradaTela({ subiu: true, carga: 62.5, cargaAnterior: 60 }))).toEqual({
      texto: "Carga subiu, 60 → 62,5 kg",
      direcao: "subir",
    });
    expect(seloHistorico(entradaTela({ tipoCarga: "corporal", subiu: true, carga: 2, cargaAnterior: 0 }))?.texto).toBe(
      "Carga subiu, corpo → 2 kg",
    );
    expect(seloHistorico(entradaTela({ tipoCarga: "assistida", subiu: true, carga: 15, cargaAnterior: 20 }))).toEqual({
      texto: "Assistência caiu, 20 → 15 kg",
      direcao: "descer",
    });
  });

  it("linhas da tabela com a formatação do Registro", () => {
    expect(linhasHistorico(entradaTela({ series: [feita(1, 62.5, 10, 2)] }))).toEqual([
      { chave: "1:-", rotulo: "1", carga: "62,5", reps: "10", rir: "2" },
    ]);
    const corporal = entradaTela({ tipoCarga: "corporal", series: [feita(1, 0, 12, 1, "E"), feita(1, 0, 11, 1, "D")] });
    expect(linhasHistorico(corporal).map((l) => [l.rotulo, l.carga])).toEqual([
      ["1 · Esq.", "corpo"],
      ["1 · Dir.", "corpo"],
    ]);
  });
});
