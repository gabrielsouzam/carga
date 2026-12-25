import { describe, expect, it } from "vitest";
import { candidata, item, opcao, serie } from "./fixtures";
import { montarHoje, montarTreino } from "./montar";
import { escolherUltimasSessoes } from "./ultima-sessao";

const ciclo = { id: 1, dataInicio: "2026-12-14" };
const treino = { id: 2, nome: "Superior A", diaSemana: 2 };

function montar(p: Partial<Parameters<typeof montarTreino>[0]> = {}) {
  return montarTreino({
    hoje: "2026-12-28",
    ciclo,
    treino,
    itens: [item({ treinoId: 2 })],
    opcoes: [opcao()],
    alternativas: [],
    ultimas: new Map(),
    seriesUltimas: [],
    itensUltimas: [],
    sessaoAberta: null,
    seriesAbertas: [],
    finalizadaHoje: null,
    deloads: new Set(),
    extrasDisponiveis: [],
    ...p,
  });
}

const tresNoTopo = (sessaoId: number, rir: number, carga = 60) =>
  [1, 2, 3].map((numero) => serie({ sessaoId, numero, carga, reps: 12, rir }));

describe("montarTreino", () => {
  it("devolve as alternativas do item com a última sessão e a sugestão de cada uma", () => {
    const ultimas = escolherUltimasSessoes([candidata({ exercicioId: 12, sessaoId: 5, data: "2026-12-21" })]);
    const r = montar({
      alternativas: [opcao({ exercicioId: 12, nome: "Rosca inclinada", nomeCurto: "Rosca", padrao: false })],
      ultimas,
      seriesUltimas: tresNoTopo(5, 2).map((s) => ({ ...s, exercicioId: 12 })),
    });
    const [alternativa] = r.itens[0]!.alternativas;
    expect(alternativa).toMatchObject({ exercicioId: 12, nomeCurto: "Rosca", padrao: false, ultima: { data: "2026-12-21", carga: 60 } });
    expect(alternativa!.sugestao).toMatchObject({ novaCarga: 62.5 });
    expect(r.itens[0]!.opcoes.map((o) => o.exercicioId)).toEqual([10]);
  });

  it("marca os extras, que contam no que falta, e só lista os disponíveis com a sessão aberta", () => {
    const extras = {
      itens: [item({ id: 1, treinoId: 2, series: 3 }), item({ id: 2, treinoId: 2, ordem: 2, series: 2, sessaoId: 9 })],
      opcoes: [opcao(), opcao({ itemId: 2, exercicioId: 12 })],
      extrasDisponiveis: [{ exercicioId: 13, nome: "Peck deck", musculo: "peito" as const }],
    };
    const fechada = montar(extras);
    expect(fechada.itens.map((i) => i.extra)).toEqual([false, true]);
    expect(fechada.extrasDisponiveis).toEqual([]);
    const aberta = montar({ ...extras, sessaoAberta: { id: 9, treinoId: 2, data: "2026-12-28", observacao: null } });
    expect(aberta.extrasDisponiveis).toHaveLength(1);
    expect(aberta.sessaoAberta!.faltam).toBe(5);
  });

  it("usa o RIR alvo da semana de hoje na meta", () => {
    expect(montar({ hoje: "2026-12-21" }).itens[0]!.meta.rir).toEqual({ min: 2, max: 3 });
    expect(montar({ hoje: "2026-12-28" }).itens[0]!.meta.rir).toEqual({ min: 1, max: 2 });
  });

  describe("na virada da semana 2 para a 3, a sugestão usa a semana da última sessão", () => {
    // Sessão no domingo 27/12 (semana 2), hoje segunda 28/12 (semana 3).
    const ultimas = escolherUltimasSessoes([candidata({ sessaoId: 5, data: "2026-12-27" })]);

    it("RIR 1 na semana 2 ficou abaixo do alvo 2 a 3: não sugere, embora hoje o alvo seja 1 a 2", () => {
      const r = montar({ ultimas, seriesUltimas: tresNoTopo(5, 1) });
      expect(r.semana).toBe(3);
      expect(r.itens[0]!.opcoes[0]!.sugestao).toBeNull();
    });

    it("RIR 2 na semana 2 sugere subir", () => {
      const r = montar({ ultimas, seriesUltimas: tresNoTopo(5, 2) });
      expect(r.itens[0]!.opcoes[0]!.sugestao).toEqual({ cargaAtual: 60, novaCarga: 62.5, direcao: "subir" });
    });

    it("usa a data_inicio do ciclo da sessão, não a do ciclo atual", () => {
      // A sessão foi na semana 5 de um ciclo antigo: o alvo era o do plano (1 a 2).
      const antigas = escolherUltimasSessoes([
        candidata({ sessaoId: 5, data: "2026-12-13", cicloDataInicio: "2026-11-09" }),
      ]);
      const r = montar({ hoje: "2026-12-15", ultimas: antigas, seriesUltimas: tresNoTopo(5, 1) });
      expect(r.itens[0]!.opcoes[0]!.sugestao?.novaCarga).toBe(62.5);
    });
  });

  describe("a sugestão usa a meta do item em que a última sessão foi feita", () => {
    // Mesa flexora (exercício 20): item 41 no Inferior A, 2 séries; item 42 no Inferior B, 3 séries.
    const mesa = { exercicioId: 20, nome: "Mesa flexora sentada", nomeCurto: "Mesa flexora" };
    const itemA = item({ id: 41, treinoId: 1, series: 2, repsMin: 10, repsMax: 12, rirMin: 0, rirMax: 1 });
    const itemB = item({ id: 42, treinoId: 4, series: 3, repsMin: 10, repsMax: 12, rirMin: 0, rirMax: 1 });
    const inferiorA = { id: 1, nome: "Inferior A", diaSemana: 1 };
    const inferiorB = { id: 4, nome: "Inferior B", diaSemana: 6 };
    // Sessão 5 na segunda 28/12 (semana 3, RIR alvo do item, 0 a 1), aberto agora no sábado 2/1 (também semana 3).
    const ultimas = escolherUltimasSessoes([candidata({ exercicioId: 20, sessaoId: 5, data: "2026-12-28" })]);
    const noTopo = (itemId: number, n: number) =>
      Array.from({ length: n }, (_, i) => serie({ sessaoId: 5, itemId, exercicioId: 20, numero: i + 1, carga: 35, reps: 12, rir: 1 }));

    it("2 de 2 séries no topo no Inferior A sugerem subir no Inferior B", () => {
      const r = montar({
        hoje: "2027-01-02",
        treino: inferiorB,
        itens: [itemB],
        opcoes: [opcao({ itemId: 42, ...mesa, incremento: 5 })],
        ultimas,
        seriesUltimas: noTopo(41, 2),
        itensUltimas: [itemA],
      });
      const op = r.itens[0]!.opcoes[0]!;
      expect(op.sugestao).toEqual({ cargaAtual: 35, novaCarga: 40, direcao: "subir" });
      // A meta mostrada continua a do item de hoje.
      expect(r.itens[0]!.meta.series).toBe(3);
    });

    it("2 de 3 séries no Inferior B não sugerem no Inferior A: a sessão ficou incompleta pela meta do B", () => {
      const r = montar({
        hoje: "2027-01-04",
        treino: inferiorA,
        itens: [itemA],
        opcoes: [opcao({ itemId: 41, ...mesa, incremento: 5 })],
        ultimas,
        seriesUltimas: noTopo(42, 2),
        itensUltimas: [itemB],
      });
      expect(r.itens[0]!.opcoes[0]!.sugestao).toBeNull();
      expect(r.itens[0]!.meta.series).toBe(2);
    });

    it("usa a meta de um item de um ciclo anterior", () => {
      // No ciclo antigo o item pedia 8 a 10: 10 reps já era o topo. No item de hoje (10 a 12), não seria.
      const antigo = item({ id: 7, treinoId: 99, series: 2, repsMin: 8, repsMax: 10, rirMin: 0, rirMax: 1 });
      const antigas = escolherUltimasSessoes([
        candidata({ exercicioId: 20, sessaoId: 5, data: "2026-12-12", cicloDataInicio: "2026-10-26" }),
      ]);
      const series = [1, 2].map((numero) =>
        serie({ sessaoId: 5, itemId: 7, exercicioId: 20, numero, carga: 30, reps: 10, rir: 1 }),
      );
      const base = {
        hoje: "2026-12-19",
        treino: inferiorB,
        itens: [itemB],
        opcoes: [opcao({ itemId: 42, ...mesa, incremento: 5 })],
        ultimas: antigas,
        seriesUltimas: series,
      };
      expect(montar({ ...base, itensUltimas: [antigo] }).itens[0]!.opcoes[0]!.sugestao?.novaCarga).toBe(35);
      // Sem o item antigo, cai na meta do item atual e não sugere.
      expect(montar({ ...base, itensUltimas: [] }).itens[0]!.opcoes[0]!.sugestao).toBeNull();
    });
  });

  it("usa o nome curto da variação e, sem ele, o nome inteiro", () => {
    const r = montar({
      opcoes: [opcao({ exercicioId: 10, nomeCurto: "Livre" }), opcao({ exercicioId: 11, nome: "Agachamento no hack", padrao: false })],
    });
    expect(r.itens[0]!.opcoes.map((o) => o.nomeCurto)).toEqual(["Livre", "Agachamento no hack"]);
  });

  it("monta a última sessão com a carga da sessão e as séries em ordem", () => {
    const graviton = opcao({ exercicioId: 30, nome: "Barra fixa no graviton", tipoCarga: "assistida", incremento: 5 });
    const ultimas = escolherUltimasSessoes([candidata({ exercicioId: 30, sessaoId: 8 })]);
    const series = [
      serie({ sessaoId: 8, exercicioId: 30, numero: 2, carga: 30 }),
      serie({ sessaoId: 8, exercicioId: 30, numero: 1, carga: 25 }),
      serie({ sessaoId: 8, exercicioId: 99, numero: 1, carga: 1 }),
    ];
    const op = montar({ opcoes: [graviton], ultimas, seriesUltimas: series }).itens[0]!.opcoes[0]!;
    expect(op.ultima?.series.map((s) => s.numero)).toEqual([1, 2]);
    expect(op.ultima?.carga).toBe(30);
  });

  it("põe a opção padrão primeiro e não traz última sessão de opção sem histórico", () => {
    const r = montar({
      opcoes: [opcao({ exercicioId: 11, nome: "Hack", padrao: false }), opcao({ exercicioId: 10, padrao: true })],
    });
    expect(r.itens[0]!.opcoes.map((o) => o.exercicioId)).toEqual([10, 11]);
    expect(r.itens[0]!.opcoes[1]).toMatchObject({ ultima: null, sugestao: null });
  });

  it("traz a sessão aberta só se for deste treino, com as séries que faltam", () => {
    const seriesAbertas = [serie({ sessaoId: 9, numero: 1 })];
    const deste = montar({ sessaoAberta: { id: 9, treinoId: 2, data: "2026-12-28", observacao: "Dormi mal." }, seriesAbertas });
    expect(deste.sessaoAberta).toMatchObject({ id: 9, faltam: 2, observacao: "Dormi mal." });
    expect(deste.sessaoAberta?.series).toHaveLength(1);

    const deOutro = montar({ sessaoAberta: { id: 9, treinoId: 3, data: "2026-12-28", observacao: null }, seriesAbertas });
    expect(deOutro.sessaoAberta).toBeNull();
  });

  it("traz a sessão finalizada hoje deste treino, com a observação", () => {
    expect(montar().finalizadaHoje).toBeNull();
    const r = montar({ finalizadaHoje: { id: 8, observacao: "Perna pesada." } });
    expect(r.finalizadaHoje).toEqual({ id: 8, observacao: "Perna pesada." });
  });
});

describe("montarTreino na semana de deload", () => {
  // Deload na semana de 28/12; hoje é 28/12 (semana 3, fora da adaptação).
  const deloads = new Set(["2026-12-28"]);

  it("devolve a meta de séries reduzida, arredondando para cima, e deload: true", () => {
    const r = montar({ deloads, itens: [item({ id: 1, treinoId: 2, series: 3 }), item({ id: 2, treinoId: 2, ordem: 2, series: 2 })], opcoes: [opcao(), opcao({ itemId: 2, exercicioId: 20 })] });
    expect(r.deload).toBe(true);
    expect(r.itens.map((i) => i.meta.series)).toEqual([2, 1]);
    expect(r.itens[0]!.meta).toMatchObject({ repsMin: 8, repsMax: 12, rir: { min: 1, max: 2 } });
    expect(montar().deload).toBe(false);
    expect(montar().itens[0]!.meta.series).toBe(3);
  });

  it("não sugere carga durante a semana de deload", () => {
    const ultimas = escolherUltimasSessoes([candidata({ sessaoId: 5, data: "2026-12-26" })], deloads);
    const seriesUltimas = tresNoTopo(5, 2);
    expect(montar({ ultimas, seriesUltimas }).itens[0]!.opcoes[0]!.sugestao).not.toBeNull();
    const r = montar({ ultimas, seriesUltimas, deloads });
    expect(r.itens[0]!.opcoes[0]!.sugestao).toBeNull();
    expect(r.itens[0]!.opcoes[0]!.ultima?.data).toBe("2026-12-26");
  });

  it("faltam da sessão aberta usa a meta reduzida", () => {
    const aberta = { id: 9, treinoId: 2, data: "2026-12-28", observacao: null };
    const seriesAbertas = [serie({ sessaoId: 9, numero: 1 })];
    expect(montar({ sessaoAberta: aberta, seriesAbertas, deloads }).sessaoAberta?.faltam).toBe(1);
    expect(montar({ sessaoAberta: aberta, seriesAbertas }).sessaoAberta?.faltam).toBe(2);
  });
});

describe("montarHoje", () => {
  const treinos = [
    { id: 4, nome: "Inferior B", diaSemana: 6, exercicios: 6, ultimaData: null },
    { id: 1, nome: "Inferior A", diaSemana: 1, exercicios: 6, ultimaData: "2026-12-14" },
    { id: 3, nome: "Superior B", diaSemana: 5, exercicios: 7, ultimaData: null },
    { id: 2, nome: "Superior A", diaSemana: 2, exercicios: 7, ultimaData: null },
  ];
  const deload = { semanaAtual: false, proximaSemana: false, seriesNaSemana: false, aviso: null };
  const base = {
    ciclo,
    treinos,
    sessaoAberta: null,
    finalizadasNaSemana: [],
    atividadesDaSemana: [],
    deload,
    lembreteMedidas: null,
  };

  it("acha o treino do dia, ordena de segunda a sábado e calcula a semana", () => {
    const r = montarHoje({ ...base, hoje: "2026-12-15" });
    expect(r.treinoDoDia).toBe(2);
    expect(r.treinos.map((t) => t.id)).toEqual([1, 2, 3, 4]);
    expect(r).toMatchObject({ semana: 1, adaptacao: true });
  });

  it.each(["2026-12-16", "2026-12-17", "2026-12-20"])("não tem treino do dia em %s", (hoje) => {
    expect(montarHoje({ ...base, hoje }).treinoDoDia).toBeNull();
  });

  it("feito hoje e treinos feitos vêm da data local da sessão", () => {
    const r = montarHoje({
      ...base,
      hoje: "2026-12-15",
      finalizadasNaSemana: [
        { treinoId: 1, data: "2026-12-14" },
        { treinoId: 2, data: "2026-12-15" },
        { treinoId: 3, data: "2026-12-14" },
        { treinoId: 2, data: "2026-12-15" },
      ],
    });
    expect(r.finalizadasHoje).toEqual([2]);
    // Um por data e treino: dois treinos no mesmo dia aparecem os dois.
    expect(r.feitosNaSemana).toEqual([
      { data: "2026-12-14", treinoId: 1 },
      { data: "2026-12-14", treinoId: 3 },
      { data: "2026-12-15", treinoId: 2 },
    ]);
  });

  it("repassa o estado do deload", () => {
    const comAviso = { ...deload, aviso: { tipo: "hora" as const, texto: "Hora do deload" } };
    expect(montarHoje({ ...base, hoje: "2026-12-15", deload: comAviso }).deload).toEqual(comAviso);
  });

  it("devolve as atividades da semana com o ritmo, sem misturar com os dias feitos", () => {
    const corrida = {
      id: 8,
      tipo: "corrida" as const,
      data: "2026-12-16",
      duracaoMin: 28,
      distanciaKm: 5.2,
      esforco: null,
      observacao: null,
      criadoEm: "2026-12-16 22:00:00",
    };
    const r = montarHoje({ ...base, hoje: "2026-12-17", atividadesDaSemana: [corrida] });
    expect(r.feitosNaSemana).toEqual([]);
    expect(r.atividadesDaSemana).toEqual([
      { id: 8, tipo: "corrida", data: "2026-12-16", duracaoMin: 28, distanciaKm: 5.2, esforco: null, observacao: null, ritmoSegKm: 323 },
    ]);
  });

  it("a sessão aberta não leva a observação para a resposta de Hoje", () => {
    const sessaoAberta = { id: 5, treinoId: 2, treinoNome: "Superior A", data: "2026-12-15", series: 3, observacao: "x" };
    expect(montarHoje({ ...base, hoje: "2026-12-15", sessaoAberta }).sessaoAberta).toEqual({
      id: 5,
      treinoId: 2,
      treinoNome: "Superior A",
      data: "2026-12-15",
      series: 3,
    });
  });
});
