import { describe, expect, it } from "vitest";
import {
  chipsHistorico,
  filtrarHistorico,
  exercicioDoGrafico,
  filtroInicial,
  graficoCarga,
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

describe("gráfico de carga", () => {
  // A API manda da mais recente para a mais antiga, com a aberta no topo.
  const entradas = [
    entradaTela({ sessaoId: 6, data: "2026-12-16", exercicioId: 10, carga: 65, series: [feita(1, 65, 8, 2)], emAndamento: true }),
    entradaTela({ sessaoId: 5, data: "2026-12-14", exercicioId: 11, carga: 100, series: [feita(1, 100, 10, 2)] }),
    entradaTela({ sessaoId: 4, data: "2026-12-07", exercicioId: 10, carga: 40, series: [feita(1, 40, 10, 3)], deload: true }),
    entradaTela({ sessaoId: 3, data: "2026-11-30", exercicioId: 10, carga: 62.5, series: [feita(1, 62.5, 10, 2)] }),
    entradaTela({ sessaoId: 1, data: "2026-11-16", exercicioId: 10, carga: 60, series: [feita(1, 60, 10, 2)] }),
  ];

  it("uma variação só, da mais antiga para a mais recente, sem a sessão em andamento", () => {
    const g = graficoCarga(entradas, 10);
    expect(g.pontos.map((p) => [p.x, p.y])).toEqual([
      ["2026-11-16", 60],
      ["2026-11-30", 62.5],
      ["2026-12-07", 40],
    ]);
    expect(g.rotuloEixo).toBe("Carga (kg)");
    expect(g.pontos[1]!.texto).toBe("30/11 · 62,5 kg");
  });

  it("deload vazado, fora da linha e marcado no texto", () => {
    const g = graficoCarga(entradas, 10);
    expect(g.pontos.map((p) => p.vazado)).toEqual([false, false, true]);
    expect(g.pontos[2]!.texto).toBe("07/12 · 40 kg · deload");
  });

  it("assistida mostra a assistência, com o rótulo de menor é melhor", () => {
    const g = graficoCarga(
      [
        entradaTela({ sessaoId: 2, data: "2026-12-14", tipoCarga: "assistida", carga: 20, series: [feita(1, 15, 8, 2), feita(2, 20, 8, 2)] }),
        entradaTela({ sessaoId: 1, data: "2026-12-07", tipoCarga: "assistida", carga: 25, series: [feita(1, 25, 8, 2)] }),
      ],
      10,
    );
    expect(g.rotuloEixo).toBe("Assistência (kg), menor é melhor");
    expect(g.pontos.map((p) => p.y)).toEqual([25, 20]);
    expect(g.pontos[1]!.texto).toBe("14/12 · assist. 20 kg");
  });

  it("por lado: um ponto por sessão, sem linha por lado", () => {
    const g = graficoCarga(
      [
        entradaTela({
          sessaoId: 2,
          data: "2026-12-14",
          carga: 10,
          series: [feita(1, 10, 10, 2, "E"), feita(1, 12, 10, 2, "D")],
        }),
        entradaTela({ sessaoId: 1, data: "2026-12-07", carga: 8, series: [feita(1, 8, 10, 2, "E"), feita(1, 8, 10, 2, "D")] }),
      ],
      10,
    );
    expect(g.pontos).toHaveLength(2);
    expect(g.pontos.map((p) => p.y)).toEqual([8, 10]);
  });

  it("corporal sem peso extra mostra a menor repetição da sessão", () => {
    const g = graficoCarga(
      [
        entradaTela({ sessaoId: 2, data: "2026-12-14", tipoCarga: "corporal", carga: 0, series: [feita(1, 0, 15, 2), feita(2, 0, 12, 1)] }),
        entradaTela({ sessaoId: 1, data: "2026-12-07", tipoCarga: "corporal", carga: 0, series: [feita(1, 0, 12, 2), feita(2, 0, 10, 1)] }),
      ],
      10,
    );
    expect(g.rotuloEixo).toBe("Repetições (menor série)");
    expect(g.pontos.map((p) => p.y)).toEqual([10, 12]);
    expect(g.pontos[1]!.texto).toBe("14/12 · 12 reps");
  });

  it("corporal com peso extra em alguma sessão mostra o peso extra", () => {
    const g = graficoCarga(
      [
        entradaTela({ sessaoId: 2, data: "2026-12-14", tipoCarga: "corporal", carga: 5, series: [feita(1, 5, 10, 2)] }),
        entradaTela({ sessaoId: 1, data: "2026-12-07", tipoCarga: "corporal", carga: 0, series: [feita(1, 0, 15, 2)] }),
      ],
      10,
    );
    expect(g.rotuloEixo).toBe("Peso extra (kg)");
    expect(g.pontos.map((p) => p.y)).toEqual([0, 5]);
    expect(g.pontos.map((p) => p.texto)).toEqual(["07/12 · corpo", "14/12 · corpo + 5 kg"]);
  });

  it("variação nunca feita: sem pontos", () => {
    expect(graficoCarga(entradas, 99).pontos).toEqual([]);
  });

  it("exercício do gráfico: a variação do filtro, ou a única do item", () => {
    expect(exercicioDoGrafico(agachamento, 11)).toBe(11);
    expect(exercicioDoGrafico(agachamento, "todas")).toBeNull();
    expect(exercicioDoGrafico(supino, "todas")).toBe(supino.opcoes[0]!.exercicioId);
  });
});
