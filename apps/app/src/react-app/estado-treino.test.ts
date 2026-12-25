import { describe, expect, it } from "vitest";
import {
  chipsVariacao,
  comObservacao,
  gruposExtras,
  podeRemover,
  itemParaHistorico,
  normalizarObservacao,
  observacaoMudou,
  comSerie,
  progressoItem,
  resumoSessao,
  semSerie,
  textoDescanso,
  textoFaltam,
  textoMeta,
  textoSugestaoLista,
  textoUltima,
  trocaBloqueada,
  variacaoDoItem,
} from "./estado-treino";
import { feita, gravada, itemTela, opcaoTela, treinoTela } from "./fixtures-tela";

const hack = opcaoTela({ exercicioId: 11, nome: "Agachamento no hack", nomeCurto: "Hack", padrao: false });
const livre = opcaoTela({ exercicioId: 10, nome: "Agachamento livre", nomeCurto: "Livre" });
const agachamento = itemTela({ opcoes: [livre, hack] });
const bulgaro = opcaoTela({ exercicioId: 30, nome: "Agachamento búlgaro com halteres", porLado: true, incremento: 2 });
const graviton = opcaoTela({ exercicioId: 40, nome: "Barra fixa no graviton", tipoCarga: "assistida", incremento: 5 });

describe("textos da lista", () => {
  it("monta a meta com o RIR alvo de hoje e o descanso", () => {
    expect(textoMeta(itemTela().meta)).toBe("3 × 6 a 10 · RIR 1 a 2 · 3 min");
    expect(textoMeta({ ...itemTela().meta, rir: { min: 2, max: 3 } })).toBe("3 × 6 a 10 · RIR 2 a 3 · 3 min");
  });

  it("escreve o descanso em minutos, com vírgula e faixa", () => {
    expect(textoDescanso({ minSeg: 120, maxSeg: 180 })).toBe("2 a 3 min");
    expect(textoDescanso({ minSeg: 90, maxSeg: 90 })).toBe("1,5 min");
    expect(textoDescanso({ minSeg: 60, maxSeg: 60 })).toBe("1 min");
  });

  it("escreve a sugestão subindo e descendo a assistência", () => {
    const sobe = opcaoTela({ sugestao: { cargaAtual: 60, novaCarga: 62.5, direcao: "subir" } });
    expect(textoSugestaoLista(sobe)).toBe("62,5 kg, antes 60 kg");
    const desce = { ...graviton, sugestao: { cargaAtual: 25, novaCarga: 20, direcao: "descer" as const } };
    expect(textoSugestaoLista(desce)).toBe("Assistência 20 kg, antes 25 kg");
    expect(textoSugestaoLista(opcaoTela())).toBeNull();
  });

  describe("última vez", () => {
    it("normal", () => {
      const op = opcaoTela({ ultima: { data: "x", carga: 60, series: [feita(1, 60, 10, 2), feita(2, 60, 9, 1), feita(3, 60, 8, 1)] } });
      expect(textoUltima(op)).toBe("Última: 60 kg × 10, 9, 8");
    });

    it("por lado", () => {
      const series = [feita(1, 12, 12, 1, "E"), feita(1, 12, 12, 1, "D"), feita(2, 12, 11, 1, "E"), feita(2, 12, 10, 1, "D")];
      expect(textoUltima({ ...bulgaro, ultima: { data: "x", carga: 12, series } })).toBe(
        "Última: 12 kg × 12, 11 esq. · 12, 10 dir.",
      );
    });

    it("assistida e corporal com 0", () => {
      const series = [feita(1, 25, 10, 2), feita(2, 25, 10, 1)];
      expect(textoUltima({ ...graviton, ultima: { data: "x", carga: 25, series } })).toBe("Última: assistência 25 kg × 10, 10");
      const corpo = opcaoTela({ tipoCarga: "corporal", ultima: { data: "x", carga: 0, series: [feita(1, 0, 12, 2)] } });
      expect(textoUltima(corpo)).toBe("Última: corpo × 12");
    });

    it("com cargas diferentes, cada série com a sua carga", () => {
      const op = opcaoTela({ ultima: { data: "x", carga: 60, series: [feita(1, 60, 10, 2), feita(2, 62.5, 9, 1)] } });
      expect(textoUltima(op)).toBe("Última: 60 × 10, 62,5 × 9");
    });

    it("primeira vez", () => {
      expect(textoUltima(opcaoTela())).toBe("Primeira vez, sem histórico");
    });
  });

  it("textoFaltam no singular e no plural", () => {
    expect(textoFaltam(1)).toBe("Falta 1 série. Finalizar mesmo assim?");
    expect(textoFaltam(4)).toBe("Faltam 4 séries. Finalizar mesmo assim?");
  });
});

describe("variação do item", () => {
  it("usa a registrada nesta sessão, senão a escolhida, senão a padrão", () => {
    expect(variacaoDoItem(agachamento, []).exercicioId).toBe(10);
    expect(variacaoDoItem(agachamento, [], 11).exercicioId).toBe(11);
    const registradaLivre = [gravada({ exercicioId: 10 })];
    expect(variacaoDoItem(agachamento, registradaLivre, 11).exercicioId).toBe(10);
  });

  describe("troca por exercício do mesmo grupo", () => {
    const leg = opcaoTela({ exercicioId: 12, nome: "Leg press 45°", nomeCurto: "Leg press", padrao: false });
    const comAlternativa = itemTela({ opcoes: [livre, hack], alternativas: [leg] });

    it("a escolhida ou registrada pode ser uma alternativa", () => {
      expect(variacaoDoItem(comAlternativa, [], 12)).toBe(leg);
      expect(variacaoDoItem(comAlternativa, [gravada({ exercicioId: 12 })])).toBe(leg);
    });

    it("chips: as opções e, no fim, a alternativa em uso", () => {
      expect(chipsVariacao(comAlternativa, livre).map((o) => o.exercicioId)).toEqual([10, 11]);
      expect(chipsVariacao(comAlternativa, leg).map((o) => o.exercicioId)).toEqual([10, 11, 12]);
    });

    it("o Histórico inclui a alternativa aberta entre as opções", () => {
      expect(itemParaHistorico(comAlternativa, 12).opcoes.map((o) => o.exercicioId)).toEqual([10, 11, 12]);
      expect(itemParaHistorico(comAlternativa, 11)).toBe(comAlternativa);
    });
  });

  it("bloqueia a troca quando o item já tem séries na sessão", () => {
    expect(trocaBloqueada(agachamento, [])).toBe(false);
    expect(trocaBloqueada(agachamento, [gravada({ itemId: 2 })])).toBe(false);
    expect(trocaBloqueada(agachamento, [gravada()])).toBe(true);
  });
});

describe("progresso", () => {
  it("conta séries registradas sem repetir vaga", () => {
    const series = [gravada({ numero: 1 }), gravada({ numero: 2 }), gravada({ numero: 2 })];
    expect(progressoItem(itemTela(), opcaoTela(), series)).toEqual({ feitas: 2, total: 3, completo: false });
  });

  it("no exercício por lado, a série conta com os dois lados", () => {
    const item = itemTela({ meta: { ...itemTela().meta, series: 2 }, opcoes: [bulgaro] });
    const series = [
      gravada({ exercicioId: 30, numero: 1, lado: "E" }),
      gravada({ exercicioId: 30, numero: 1, lado: "D" }),
      gravada({ exercicioId: 30, numero: 2, lado: "E" }),
    ];
    expect(progressoItem(item, bulgaro, series)).toEqual({ feitas: 1, total: 2, completo: false });
  });

  it("resume a sessão contando os dois lados", () => {
    const item2 = itemTela({ id: 2, meta: { ...itemTela().meta, series: 2 }, opcoes: [bulgaro] });
    const treino = treinoTela({
      itens: [itemTela(), item2],
      sessaoAberta: {
        id: 9,
        data: "x",
        faltam: 0,
        series: [gravada(), gravada({ itemId: 2, exercicioId: 30, numero: 1, lado: "E" })],
        observacao: null,
      },
    });
    expect(resumoSessao(treino, {})).toEqual({ registradas: 2, planejadas: 7 });
  });
});

describe("estado local depois do servidor", () => {
  it("comSerie troca a vaga corrigida e semSerie tira a apagada", () => {
    const a = gravada({ id: 1, numero: 1, carga: 60 });
    const t = treinoTela({ sessaoAberta: { id: 9, data: "x", faltam: 2, series: [a], observacao: null } });
    const corrigida = comSerie(t, { ...a, carga: 62.5 });
    expect(corrigida.sessaoAberta!.series).toEqual([{ ...a, carga: 62.5 }]);
    expect(semSerie(corrigida, 1).sessaoAberta!.series).toEqual([]);
  });
});

describe("observação do treino", () => {
  it("normaliza como o servidor: aparada, vazia vira null", () => {
    expect(normalizarObservacao("  Dormi mal. ")).toBe("Dormi mal.");
    expect(normalizarObservacao(" \n ")).toBeNull();
  });

  it("só muda se o texto normalizado for diferente do gravado", () => {
    expect(observacaoMudou(null, "   ")).toBe(false);
    expect(observacaoMudou("Dormi mal.", "Dormi mal. ")).toBe(false);
    expect(observacaoMudou("Dormi mal.", "")).toBe(true);
    expect(observacaoMudou(null, "Perna pesada")).toBe(true);
  });
});

describe("comObservacao", () => {
  it("atualiza só a sessão com o id gravado", () => {
    const t = treinoTela({ finalizadaHoje: null });
    expect(comObservacao(t, 9, "Dormi mal.").sessaoAberta?.observacao).toBe("Dormi mal.");
    expect(comObservacao(t, 8, "x")).toEqual(t);
    const lida = treinoTela({ sessaoAberta: null, finalizadaHoje: { id: 8, observacao: null } });
    expect(comObservacao(lida, 8, "Perna pesada.").finalizadaHoje).toEqual({ id: 8, observacao: "Perna pesada." });
  });
});

describe("exercício extra", () => {
  it("agrupa por músculo na ordem do volume e por nome; sem músculo vai para Outros", () => {
    const grupos = gruposExtras([
      { exercicioId: 1, nome: "Sem músculo", musculo: null },
      { exercicioId: 2, nome: "Rosca Scott", musculo: "biceps" },
      { exercicioId: 3, nome: "Rosca inclinada", musculo: "biceps" },
      { exercicioId: 4, nome: "Peck deck", musculo: "peito" },
    ]);
    expect(grupos.map((g) => [g.nome, g.exercicios.map((e) => e.exercicioId)])).toEqual([
      ["Peito", [4]],
      ["Bíceps", [3, 2]],
      ["Outros", [1]],
    ]);
  });

  it("só remove um extra sem séries", () => {
    expect(podeRemover(itemTela({ extra: true }), [])).toBe(true);
    expect(podeRemover(itemTela({ extra: true }), [gravada({ itemId: 1 })])).toBe(false);
    expect(podeRemover(itemTela(), [])).toBe(false);
  });
});
