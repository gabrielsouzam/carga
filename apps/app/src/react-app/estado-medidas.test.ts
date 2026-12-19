import { describe, expect, it } from "vitest";
import type { AvaliacaoResposta, MedidaResposta } from "../worker/api/tipos";
import {
  GRUPOS_FORMULARIO,
  corpoDoRascunho,
  dataAvaliacao,
  formatarDiferenca,
  graficoMedidas,
  opcoesGraficoMedidas,
  linhaListaAvaliacao,
  linhasValores,
  rascunhoInicial,
  textoSomaDobras,
} from "./estado-medidas";

const dobra = (ponto: MedidaResposta["ponto"], nome: string, valor: number): MedidaResposta => ({
  ponto,
  nome,
  tipo: "dobra",
  unidade: "mm",
  valor,
});
const circ = (ponto: MedidaResposta["ponto"], nome: string, valor: number): MedidaResposta => ({
  ponto,
  nome,
  tipo: "circunferencia",
  unidade: "cm",
  valor,
});

const avaliacao = (p: Partial<AvaliacaoResposta> = {}): AvaliacaoResposta => ({
  id: 2,
  data: "2026-12-15",
  pesoKg: 82.4,
  observacao: null,
  medidas: [dobra("triceps", "Tríceps", 13), dobra("abdominal", "Abdominal", 21.5), circ("cintura", "Cintura", 84.5)],
  somaDobras: { soma: 34.5, pontos: 2 },
  comparacao: null,
  ...p,
});

describe("formatarDiferenca", () => {
  it("usa sinal, vírgula decimal e zero sem sinal", () => {
    expect(formatarDiferenca(-6, "mm")).toBe("−6 mm");
    expect(formatarDiferenca(0.5, "cm")).toBe("+0,5 cm");
    expect(formatarDiferenca(0, "kg")).toBe("0 kg");
    expect(formatarDiferenca(-0.6000000000000085, "kg")).toBe("−0,6 kg");
  });
});

describe("textoSomaDobras", () => {
  it("com comparação, soma só as dobras em comum e mostra a diferença", () => {
    const a = avaliacao({
      comparacao: { somaDobras: { atual: 84, anterior: 90, pontos: 7 }, diferencas: [], diferencaPeso: null },
    });
    expect(textoSomaDobras(a)).toBe("Soma de 7 dobras: 84 mm, −6 mm");
  });

  it("no singular com uma dobra", () => {
    const a = avaliacao({
      comparacao: { somaDobras: { atual: 13, anterior: 12.5, pontos: 1 }, diferencas: [], diferencaPeso: null },
    });
    expect(textoSomaDobras(a)).toBe("Soma de 1 dobra: 13 mm, +0,5 mm");
  });

  it("sem comparação, a soma desta avaliação sem diferença; sem dobras, nada", () => {
    expect(textoSomaDobras(avaliacao())).toBe("Soma de 2 dobras: 34,5 mm");
    expect(textoSomaDobras(avaliacao({ medidas: [], somaDobras: { soma: 0, pontos: 0 } }))).toBeNull();
  });
});

describe("lista e valores", () => {
  it("data com ano e resumo do que foi medido", () => {
    expect(dataAvaliacao("2026-12-05")).toBe("5 de dez de 2026");
    expect(linhaListaAvaliacao(avaliacao())).toEqual({
      data: "15 de dez de 2026",
      texto: "82,4 kg · 2 dobras · 1 circunferência",
    });
    expect(linhaListaAvaliacao(avaliacao({ pesoKg: null, medidas: [circ("cintura", "Cintura", 84)] })).texto).toBe(
      "1 circunferência",
    );
  });

  it("peso e medidas com a diferença só onde há comparação", () => {
    const a = avaliacao({
      comparacao: {
        somaDobras: { atual: 13, anterior: 14, pontos: 1 },
        diferencas: [dobra("triceps", "Tríceps", -1)],
        diferencaPeso: -0.6,
      },
    });
    expect(linhasValores(a)).toEqual([
      { chave: "peso", nome: "Peso", valor: "82,4 kg", diferenca: "−0,6 kg" },
      { chave: "triceps", nome: "Tríceps", valor: "13 mm", diferenca: "−1 mm" },
      { chave: "abdominal", nome: "Abdominal", valor: "21,5 mm", diferenca: null },
      { chave: "cintura", nome: "Cintura", valor: "84,5 cm", diferenca: null },
    ]);
  });
});

describe("formulário", () => {
  it("tem os dois grupos com 9 dobras e 10 circunferências", () => {
    expect(GRUPOS_FORMULARIO.map((g) => [g.titulo, g.pontos.length])).toEqual([
      ["Dobras (mm)", 9],
      ["Circunferências (cm)", 10],
    ]);
  });

  it("começa com a data de hoje e os campos vazios", () => {
    const r = rascunhoInicial({ hoje: "2026-12-19" });
    expect(r.data).toBe("2026-12-19");
    expect(r.peso).toBe("");
    expect(Object.values(r.valores).every((v) => v === "")).toBe(true);
  });

  it("na edição, preenche com vírgula decimal", () => {
    const r = rascunhoInicial({ hoje: "2026-12-19", avaliacao: avaliacao({ observacao: "manhã" }) });
    expect(r).toMatchObject({ data: "2026-12-15", peso: "82,4", observacao: "manhã" });
    expect(r.valores.abdominal).toBe("21,5");
    expect(r.valores.peitoral).toBe("");
  });

  it("lê vírgula, ignora campos vazios e apara a observação", () => {
    const r = rascunhoInicial({ hoje: "2026-12-19" });
    r.peso = "82,4";
    r.valores.cintura = " 84,5 ";
    r.valores.triceps = "12";
    r.observacao = "  ";
    expect(corpoDoRascunho(r)).toEqual({
      ok: true,
      corpo: {
        data: "2026-12-19",
        pesoKg: 82.4,
        observacao: null,
        medidas: [
          { ponto: "triceps", valor: 12 },
          { ponto: "cintura", valor: 84.5 },
        ],
      },
    });
  });

  it("recusa texto que não é número", () => {
    const r = rascunhoInicial({ hoje: "2026-12-19" });
    r.valores.coxa = "12a";
    expect(corpoDoRascunho(r)).toEqual({ ok: false, erro: "Valor inválido em Coxa. Use números, como 12,5." });
    r.valores.coxa = "";
    r.peso = "oitenta";
    expect(corpoDoRascunho(r)).toEqual({ ok: false, erro: "Peso inválido. Use números, como 82,4." });
  });
});

describe("gráfico de medidas", () => {
  // A API manda da mais recente para a mais antiga.
  const lista = [
    avaliacao({
      id: 3,
      data: "2026-12-15",
      pesoKg: 81,
      medidas: [dobra("triceps", "Tríceps", 12), dobra("abdominal", "Abdominal", 20), dobra("coxa", "Coxa", 15), circ("cintura", "Cintura", 84)],
    }),
    avaliacao({
      id: 2,
      data: "2026-11-15",
      pesoKg: null,
      medidas: [dobra("triceps", "Tríceps", 13), dobra("abdominal", "Abdominal", 21), dobra("peitoral", "Peitoral", 9)],
    }),
    avaliacao({
      id: 1,
      data: "2026-10-15",
      pesoKg: 83,
      medidas: [dobra("triceps", "Tríceps", 14), dobra("abdominal", "Abdominal", 22.5), dobra("coxa", "Coxa", 16)],
    }),
  ];

  it("opções: peso, soma e os pontos com pelo menos 2 avaliações, na ordem do catálogo", () => {
    expect(opcoesGraficoMedidas(lista)).toEqual([
      { valor: "peso", rotulo: "Peso" },
      { valor: "soma", rotulo: "Soma das dobras" },
      { valor: "triceps", rotulo: "Tríceps" },
      { valor: "abdominal", rotulo: "Abdominal" },
      { valor: "coxa", rotulo: "Coxa" },
    ]);
  });

  it("um ponto com 1 avaliação só não aparece na escolha", () => {
    const valores = opcoesGraficoMedidas(lista).map((o) => o.valor);
    expect(valores).not.toContain("peitoral");
    expect(valores).not.toContain("cintura");
  });

  it("soma só com as dobras presentes em todas, e diz quantas entraram", () => {
    const g = graficoMedidas(lista, "soma");
    expect(g.pontos.map((p) => [p.x, p.y])).toEqual([
      ["2026-10-15", 36.5],
      ["2026-11-15", 34],
      ["2026-12-15", 32],
    ]);
    expect(g.nota).toBe("Soma de 2 dobras presentes em todas as avaliações: Tríceps e Abdominal.");
    expect(g.rotuloEixo).toBe("Soma das dobras (mm)");
    expect(g.pontos[2]!.texto).toBe("15 de dez de 2026 · 32 mm");
  });

  it("sem dobra comum a todas, a opção da soma some", () => {
    const semComum = [
      lista[0]!,
      avaliacao({ id: 2, data: "2026-11-15", medidas: [dobra("peitoral", "Peitoral", 9)] }),
    ];
    expect(opcoesGraficoMedidas(semComum).map((o) => o.valor)).not.toContain("soma");
  });

  it("peso e ponto: só as avaliações que têm o valor, da mais antiga para a mais recente", () => {
    const peso = graficoMedidas(lista, "peso");
    expect(peso.pontos.map((p) => [p.x, p.y])).toEqual([
      ["2026-10-15", 83],
      ["2026-12-15", 81],
    ]);
    expect(peso.rotuloEixo).toBe("Peso (kg)");
    expect(peso.nota).toBeNull();
    const coxa = graficoMedidas(lista, "coxa");
    expect(coxa.rotuloEixo).toBe("Coxa (mm)");
    expect(coxa.pontos.map((p) => p.y)).toEqual([16, 15]);
    expect(graficoMedidas(lista, "cintura").pontos).toHaveLength(1);
  });
});
