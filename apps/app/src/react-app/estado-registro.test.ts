import { describe, expect, it } from "vitest";
import {
  aposConfirmar,
  avisoNumero,
  chaveLinha,
  lerNumero,
  linhasRegistro,
  passo,
  preencher,
  rotuloAtiva,
  rotuloCarga,
  rotuloLinha,
  serieAtiva,
  textoBotao,
  textoSugestaoRegistro,
  textoUltimaSerie,
  textoValor,
} from "./estado-registro";
import { feita, gravada, itemTela, opcaoTela } from "./fixtures-tela";

const ultimaSupino = { data: "x", carga: 60, series: [feita(1, 60, 10, 2), feita(2, 60, 9, 1), feita(3, 60, 8, 1)] };
const supino = opcaoTela({ ultima: ultimaSupino });
const comSugestao = opcaoTela({
  ultima: { data: "x", carga: 60, series: [1, 2, 3].map((n) => feita(n, 60, 10, 2)) },
  sugestao: { cargaAtual: 60, novaCarga: 62.5, direcao: "subir" },
});
const item = itemTela();

const bulgaro = opcaoTela({
  exercicioId: 30,
  porLado: true,
  incremento: 2,
  ultima: {
    data: "x",
    carga: 12,
    series: [feita(1, 12, 12, 1, "E"), feita(1, 12, 11, 1, "D"), feita(2, 12, 10, 0, "E"), feita(2, 12, 9, 0, "D")],
  },
});
const itemBulgaro = itemTela({ id: 3, meta: { ...item.meta, series: 2 }, opcoes: [bulgaro] });
const primeiraVez = opcaoTela();

describe("pré-preenchimento", () => {
  it("sem sugestão, usa carga, reps e RIR da mesma série na última sessão", () => {
    expect(preencher(supino, 2, null)).toEqual({ carga: 60, reps: 9, rir: 1 });
  });

  it("com sugestão, a carga é a nova; reps e RIR continuam os da última", () => {
    expect(preencher(comSugestao, 1, null)).toEqual({ carga: 62.5, reps: 10, rir: 2 });
  });

  it("no exercício por lado, usa a mesma série e o mesmo lado", () => {
    expect(preencher(bulgaro, 2, "D")).toEqual({ carga: 12, reps: 9, rir: 0 });
    expect(preencher(bulgaro, 1, "E")).toEqual({ carga: 12, reps: 12, rir: 1 });
  });

  it("se a última sessão teve menos séries, usa a última daquele lado", () => {
    const curta = opcaoTela({ ultima: { data: "x", carga: 60, series: [feita(1, 60, 10, 2), feita(2, 60, 9, 1)] } });
    expect(preencher(curta, 3, null)).toEqual({ carga: 60, reps: 9, rir: 1 });
  });

  it("primeira vez: tudo vazio", () => {
    expect(preencher(primeiraVez, 1, null)).toEqual({ carga: null, reps: null, rir: null });
  });
});

describe("linhas e série ativa", () => {
  it("uma linha por série; a ativa é a primeira sem registro", () => {
    const linhas = linhasRegistro(item, supino, [gravada({ numero: 1, carga: 60, reps: 10, rir: 2 })], {});
    expect(linhas.map((l) => [l.numero, !!l.gravada])).toEqual([
      [1, true],
      [2, false],
      [3, false],
    ]);
    expect(serieAtiva(linhas, null)?.numero).toBe(2);
    expect(linhas[1]!.ultima).toEqual(feita(2, 60, 9, 1));
  });

  it("a linha selecionada vira a ativa, mesmo confirmada", () => {
    const linhas = linhasRegistro(item, supino, [gravada({ numero: 1 })], {});
    expect(serieAtiva(linhas, chaveLinha(1, 10, 1, null))?.numero).toBe(1);
  });

  it("todas registradas: nenhuma ativa", () => {
    const series = [1, 2, 3].map((numero) => gravada({ numero }));
    expect(serieAtiva(linhasRegistro(item, supino, series, {}), null)).toBeNull();
  });

  it("por lado: série e lado, esquerdo antes do direito", () => {
    const linhas = linhasRegistro(itemBulgaro, bulgaro, [], {});
    expect(linhas.map(rotuloLinha)).toEqual(["1 · Esq.", "1 · Dir.", "2 · Esq.", "2 · Dir."]);
    expect(rotuloAtiva(linhas[0]!, 2)).toBe("Série 1 de 2 · Esquerda");
    expect(textoBotao(linhas[1]!)).toBe("Confirmar série 1, direita");
  });

  it("séries de outra variação não aparecem nas linhas desta", () => {
    const linhas = linhasRegistro(item, supino, [gravada({ exercicioId: 11 })], {});
    expect(linhas.every((l) => !l.gravada)).toBe(true);
  });

  it("o rascunho vence o gravado e o pré-preenchimento", () => {
    const chave = chaveLinha(1, 10, 1, null);
    const linhas = linhasRegistro(item, supino, [gravada({ numero: 1 })], { [chave]: { carga: 65, reps: 8, rir: 1 } });
    expect(linhas[0]!.valores).toEqual({ carga: 65, reps: 8, rir: 1 });
    expect(textoBotao(linhas[0]!)).toBe("Salvar correção");
  });
});

describe("pré-preenchimento pela série anterior", () => {
  it("a série seguinte mostra a série feita nesta sessão, não a da última sessão", () => {
    const linhas = linhasRegistro(item, supino, [gravada({ numero: 1, carga: 62.5, reps: 7, rir: 1 })], {});
    expect(linhas[1]!.valores).toEqual({ carga: 62.5, reps: 7, rir: 1 });
    expect(linhas[2]!.valores).toEqual({ carga: 62.5, reps: 7, rir: 1 });
  });

  it("vem sempre da última série feita, não da primeira", () => {
    const series = [gravada({ numero: 1, carga: 60, reps: 10, rir: 2 }), gravada({ numero: 2, carga: 60, reps: 8, rir: 1 })];
    const linhas = linhasRegistro(item, primeiraVez, series, {});
    expect(linhas[2]!.valores).toEqual({ carga: 60, reps: 8, rir: 1 });
  });

  it("por lado: cada lado vem da série anterior do mesmo lado", () => {
    const series = [
      gravada({ itemId: 3, exercicioId: 30, numero: 1, lado: "E", carga: 12, reps: 11, rir: 1 }),
      gravada({ itemId: 3, exercicioId: 30, numero: 1, lado: "D", carga: 14, reps: 9, rir: 0 }),
    ];
    const linhas = linhasRegistro(itemBulgaro, bulgaro, series, {});
    expect(linhas[2]!.valores).toEqual({ carga: 12, reps: 11, rir: 1 }); // 2 · Esq.
    expect(linhas[3]!.valores).toEqual({ carga: 14, reps: 9, rir: 0 }); // 2 · Dir.
  });

  it("série de outra variação não serve de anterior", () => {
    const linhas = linhasRegistro(item, supino, [gravada({ exercicioId: 11, numero: 1, carga: 30 })], {});
    expect(linhas[1]!.valores).toEqual({ carga: 60, reps: 9, rir: 1 });
  });

  it("o rascunho digitado numa série seguinte vence", () => {
    const chave3 = chaveLinha(1, 10, 3, null);
    const linhas = linhasRegistro(item, supino, [gravada({ numero: 2, carga: 60, reps: 8, rir: 1 })], {
      [chave3]: { carga: 55, reps: 12, rir: 2 },
    });
    expect(linhas[2]!.valores).toEqual({ carga: 55, reps: 12, rir: 2 });
  });

  it("ao confirmar, só o rascunho da confirmada sai", () => {
    const chave1 = chaveLinha(1, 10, 1, null);
    const chave3 = chaveLinha(1, 10, 3, null);
    const rascunho = { carga: 65, reps: 8, rir: 1 };
    expect(aposConfirmar({ chave: chave1 }, { [chave1]: rascunho, [chave3]: rascunho })).toEqual({ [chave3]: rascunho });
  });
});

describe("campos", () => {
  const ctx = { incremento: 2.5, repsMin: 6, rirMax: 2 };

  it("a carga muda pelo incremento e não fica negativa", () => {
    expect(passo("carga", 60, 1, ctx)).toBe(62.5);
    expect(passo("carga", 1, -1, ctx)).toBe(0);
    expect(passo("carga", 0.1, 1, { ...ctx, incremento: 0.2 })).toBe(0.3);
  });

  it("reps de 1 em 1 e RIR de 0 a 5", () => {
    expect(passo("reps", 10, -1, ctx)).toBe(9);
    expect(passo("reps", 0, -1, ctx)).toBe(0);
    expect(passo("rir", 5, 1, ctx)).toBe(5);
    expect(passo("rir", 0, -1, ctx)).toBe(0);
  });

  it("campo vazio: carga pede digitação, reps e RIR começam na meta", () => {
    expect(passo("carga", null, 1, ctx)).toBe("digitar");
    expect(passo("reps", null, 1, ctx)).toBe(6);
    expect(passo("rir", null, 1, ctx)).toBe(2);
  });

  it("lê número com vírgula", () => {
    expect(lerNumero("62,5", "carga")).toBe(62.5);
    expect(lerNumero(" 10 ", "reps")).toBe(10);
    expect(lerNumero("9,5", "reps")).toBeNull();
    expect(lerNumero("", "carga")).toBeNull();
    expect(lerNumero("-2", "carga")).toBeNull();
    expect(lerNumero("abc", "carga")).toBeNull();
    expect(lerNumero("5", "rir")).toBe(5);
    // Acima de 5 é recusado (o campo mantém o valor anterior), não trocado por 5.
    expect(lerNumero("7", "rir")).toBeNull();
  });

  it("avisa quando o RIR digitado passa de 5", () => {
    expect(avisoNumero("7", "rir")).toBe("RIR vai de 0 a 5");
    expect(avisoNumero(" 12 ", "rir")).toBe("RIR vai de 0 a 5");
    expect(avisoNumero("5", "rir")).toBeNull();
    expect(avisoNumero("abc", "rir")).toBeNull();
    expect(avisoNumero("7", "reps")).toBeNull();
  });

  it("rótulo da carga por tipo", () => {
    expect(rotuloCarga("normal")).toBe("kg");
    expect(rotuloCarga("assistida")).toBe("Assist. kg");
    expect(rotuloCarga("corporal")).toBe("Extra kg");
  });

  it("valor na tela: carga corporal 0 como corpo e vazio como dica", () => {
    const meta = { repsMin: 10, repsMax: 15, rir: { min: 1, max: 2 } };
    expect(textoValor("carga", { carga: 0, reps: 12, rir: 1 }, "corporal", meta)).toEqual({ texto: "corpo", dica: false });
    expect(textoValor("carga", { carga: 62.5, reps: 12, rir: 1 }, "normal", meta)).toEqual({ texto: "62,5", dica: false });
    const vazio = { carga: null, reps: null, rir: null };
    expect(textoValor("reps", vazio, "normal", meta)).toEqual({ texto: "10–15", dica: true });
    expect(textoValor("rir", vazio, "normal", meta)).toEqual({ texto: "1–2", dica: true });
  });

  it("botão desabilitado enquanto falta valor", () => {
    const linhas = linhasRegistro(item, primeiraVez, [], {});
    expect(textoBotao(linhas[0]!)).toBe("Preencha carga, reps e RIR");
    expect(textoBotao(linhasRegistro(item, supino, [], {})[1]!)).toBe("Confirmar série 2");
  });
});

describe("textos do Registro", () => {
  it("última vez da mesma série e lado", () => {
    const linhas = linhasRegistro(item, supino, [], {});
    expect(textoUltimaSerie(linhas[1]!, "normal")).toBe("Última: 60 kg × 9 · RIR 1");
    expect(textoUltimaSerie({ ultima: feita(1, 0, 12, 2) }, "corporal")).toBe("Última: corpo × 12 · RIR 2");
    expect(textoUltimaSerie({ ultima: null }, "normal")).toBe("Sem registro anterior");
  });

  it("sugestão normal", () => {
    expect(textoSugestaoRegistro(comSugestao)).toEqual({
      titulo: "Subir para 62,5 kg.",
      detalhe: "Na última você fez 10, 10, 10 com 60 kg.",
    });
  });

  it("sugestão assistida", () => {
    const op = opcaoTela({
      tipoCarga: "assistida",
      ultima: { data: "x", carga: 25, series: [1, 2, 3].map((n) => feita(n, 25, 10, 2)) },
      sugestao: { cargaAtual: 25, novaCarga: 20, direcao: "descer" },
    });
    expect(textoSugestaoRegistro(op)).toEqual({
      titulo: "Baixar a assistência para 20 kg.",
      detalhe: "Na última você fez 10, 10, 10 com 25 kg de assistência.",
    });
  });

  it("sugestão corporal saindo do peso do corpo", () => {
    const op = opcaoTela({
      tipoCarga: "corporal",
      ultima: { data: "x", carga: 0, series: [1, 2, 3].map((n) => feita(n, 0, 15, 2)) },
      sugestao: { cargaAtual: 0, novaCarga: 2, direcao: "subir" },
    });
    expect(textoSugestaoRegistro(op)).toEqual({
      titulo: "Subir para 2 kg de peso extra.",
      detalhe: "Na última você fez 15, 15, 15 só com o peso do corpo.",
    });
    expect(textoSugestaoRegistro(supino)).toBeNull();
  });
});
