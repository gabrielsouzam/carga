import { describe, expect, it } from "vitest";
import { candidata, item, opcao, serie } from "./fixtures";
import { montarTreino } from "./montar";
import { escolherUltimasSessoes } from "./ultima-sessao";

const LIVRE = 10;
const HACK = 11;
const MESA = 20;

describe("escolherUltimasSessoes", () => {
  it("ignora a sessão aberta, mesmo sendo a mais recente", () => {
    const ultimas = escolherUltimasSessoes([
      candidata({ sessaoId: 1, data: "2026-12-14" }),
      candidata({ sessaoId: 2, data: "2026-12-21", finalizadaEm: null }),
    ]);
    expect(ultimas.get(LIVRE)?.sessaoId).toBe(1);
  });

  it("escolhe por variação: o hack não entra no histórico do agachamento livre", () => {
    const ultimas = escolherUltimasSessoes([
      candidata({ exercicioId: LIVRE, sessaoId: 1, data: "2026-12-14" }),
      candidata({ exercicioId: HACK, sessaoId: 2, data: "2026-12-21" }),
    ]);
    expect(ultimas.get(LIVRE)?.sessaoId).toBe(1);
    expect(ultimas.get(HACK)?.sessaoId).toBe(2);
  });

  it("vale uma sessão de um ciclo anterior", () => {
    const ultimas = escolherUltimasSessoes([
      candidata({ sessaoId: 7, data: "2026-11-30", cicloDataInicio: "2026-09-07" }),
    ]);
    expect(ultimas.get(LIVRE)).toMatchObject({ sessaoId: 7, cicloDataInicio: "2026-09-07" });
  });

  it("na mesma data, desempata por criado_em e depois por id", () => {
    const ultimas = escolherUltimasSessoes([
      candidata({ sessaoId: 9, criadoEm: "2026-12-14 10:00:00" }),
      candidata({ sessaoId: 3, criadoEm: "2026-12-14 18:00:00" }),
      candidata({ exercicioId: HACK, sessaoId: 4 }),
      candidata({ exercicioId: HACK, sessaoId: 5 }),
    ]);
    expect(ultimas.get(LIVRE)?.sessaoId).toBe(3);
    expect(ultimas.get(HACK)?.sessaoId).toBe(5);
  });

  it("a mesa flexora tem um histórico só, montado igual no Inferior A e no Inferior B", () => {
    // Última sessão da mesa foi no sábado (Inferior B, treino 4).
    const linhas = [
      candidata({ exercicioId: MESA, sessaoId: 1, data: "2026-12-14" }),
      candidata({ exercicioId: MESA, sessaoId: 2, data: "2026-12-19" }),
    ];
    const ultimas = escolherUltimasSessoes(linhas);
    const seriesUltimas = [1, 2, 3].map((numero) =>
      serie({ sessaoId: 2, itemId: 40, exercicioId: MESA, numero, carga: 35, reps: 12, rir: 2 }),
    );
    const montar = (treinoId: number, itemId: number) =>
      montarTreino({
        hoje: "2026-12-21",
        ciclo: { id: 1, dataInicio: "2026-12-14" },
        treino: { id: treinoId, nome: "x", diaSemana: 1 },
        itens: [item({ id: itemId, treinoId })],
        opcoes: [opcao({ itemId, exercicioId: MESA, nome: "Mesa flexora sentada", incremento: 5 })],
        alternativas: [],
        ultimas,
        seriesUltimas,
        // No Inferior A, o item da última sessão (40) vem de fora do treino.
        itensUltimas: [item({ id: 40, treinoId: 4 })],
        sessaoAberta: null,
        seriesAbertas: [],
        finalizadaHoje: null,
        deloads: new Set(),
        extrasDisponiveis: [],
      }).itens[0]!.opcoes[0]!;

    const naSegunda = montar(1, 10);
    const noSabado = montar(4, 40);
    expect(naSegunda.ultima?.data).toBe("2026-12-19");
    expect(naSegunda).toEqual(noSabado);
    expect(naSegunda.ultima?.series).toHaveLength(3);
  });

  describe("semana de deload", () => {
    // Deload na semana de 21/12. Hoje é 28/12, a semana seguinte.
    const deloads = new Set(["2026-12-21"]);

    it("a sugestão ignora a sessão de deload e usa a anterior", () => {
      const linhas = [
        candidata({ sessaoId: 1, data: "2026-12-19" }),
        candidata({ sessaoId: 2, data: "2026-12-23" }),
      ];
      expect(escolherUltimasSessoes(linhas).get(LIVRE)?.sessaoId).toBe(2);
      const ultimas = escolherUltimasSessoes(linhas, deloads);
      expect(ultimas.get(LIVRE)).toMatchObject({ sessaoId: 1, deload: false });

      // Antes do deload: 3 de 3 no topo. No deload: 2 séries, que travariam a sugestão.
      const seriesUltimas = [
        ...[1, 2, 3].map((numero) => serie({ sessaoId: 1, numero, carga: 60, reps: 12, rir: 2 })),
        ...[1, 2].map((numero) => serie({ sessaoId: 2, numero, carga: 60, reps: 12, rir: 2 })),
      ];
      const r = montarTreino({
        hoje: "2026-12-28",
        ciclo: { id: 1, dataInicio: "2026-12-07" },
        treino: { id: 1, nome: "Inferior A", diaSemana: 1 },
        itens: [item()],
        opcoes: [opcao()],
        alternativas: [],
        ultimas,
        seriesUltimas,
        itensUltimas: [],
        sessaoAberta: null,
        seriesAbertas: [],
        finalizadaHoje: null,
        deloads,
        extrasDisponiveis: [],
      }).itens[0]!.opcoes[0]!;
      expect(r.ultima?.data).toBe("2026-12-19");
      expect(r.sugestao).toEqual({ cargaAtual: 60, novaCarga: 62.5, direcao: "subir" });
    });

    it("exercício feito só em deload: usa a sessão de deload, sem sugestão", () => {
      const ultimas = escolherUltimasSessoes([candidata({ sessaoId: 2, data: "2026-12-23" })], deloads);
      expect(ultimas.get(LIVRE)).toMatchObject({ sessaoId: 2, deload: true });
      const r = montarTreino({
        hoje: "2026-12-28",
        ciclo: { id: 1, dataInicio: "2026-12-07" },
        treino: { id: 1, nome: "Inferior A", diaSemana: 1 },
        itens: [item({ series: 1 })],
        opcoes: [opcao()],
        alternativas: [],
        ultimas,
        seriesUltimas: [serie({ sessaoId: 2, numero: 1, carga: 60, reps: 12, rir: 2 })],
        itensUltimas: [],
        sessaoAberta: null,
        seriesAbertas: [],
        finalizadaHoje: null,
        deloads,
        extrasDisponiveis: [],
      }).itens[0]!.opcoes[0]!;
      expect(r.ultima?.data).toBe("2026-12-23");
      expect(r.sugestao).toBeNull();
    });
  });
});
