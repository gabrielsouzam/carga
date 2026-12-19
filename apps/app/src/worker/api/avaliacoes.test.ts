import { describe, expect, it } from "vitest";
import { ehConflitoAvaliacao, lerAvaliacao, montarAvaliacoes } from "./avaliacoes";
import type { LinhaAvaliacao } from "./linhas";

const HOJE = "2026-12-19";

describe("lerAvaliacao", () => {
  it("lê o corpo completo, aparando a observação e ordenando as medidas pelo catálogo", () => {
    const lida = lerAvaliacao(
      {
        data: "2026-12-18",
        pesoKg: 82.4,
        observacao: "  mesmo avaliador  ",
        medidas: [
          { ponto: "cintura", valor: 84 },
          { ponto: "triceps", valor: 12.5 },
        ],
      },
      HOJE,
    );
    expect(lida).toEqual({
      ok: true,
      avaliacao: {
        data: "2026-12-18",
        pesoKg: 82.4,
        observacao: "mesmo avaliador",
        medidas: [
          { ponto: "triceps", valor: 12.5 },
          { ponto: "cintura", valor: 84 },
        ],
      },
    });
  });

  it("peso, observação e medidas são opcionais, mas não todos vazios", () => {
    expect(lerAvaliacao({ data: HOJE, pesoKg: 80 }, HOJE)).toMatchObject({ ok: true });
    expect(lerAvaliacao({ data: HOJE }, HOJE)).toEqual({ ok: false, erro: "Informe o peso ou pelo menos uma medida." });
  });

  it("arredonda a uma casa o resíduo do ponto flutuante", () => {
    const lida = lerAvaliacao({ data: HOJE, pesoKg: 80.1 + 0.2 }, HOJE);
    expect(lida.ok && lida.avaliacao.pesoKg).toBe(80.3);
  });

  it("recusa tipos JSON errados com mensagem em português", () => {
    expect(lerAvaliacao(null, HOJE)).toEqual({ ok: false, erro: "Corpo da requisição inválido." });
    expect(lerAvaliacao({ data: 20261219 }, HOJE)).toEqual({ ok: false, erro: "Data inválida. Use AAAA-MM-DD." });
    expect(lerAvaliacao({ data: HOJE, pesoKg: "80" }, HOJE)).toEqual({
      ok: false,
      erro: "pesoKg deve ser um número ou nulo.",
    });
    expect(lerAvaliacao({ data: HOJE, medidas: {} }, HOJE)).toEqual({ ok: false, erro: "medidas deve ser uma lista." });
    expect(lerAvaliacao({ data: HOJE, medidas: [{ ponto: "triceps", valor: "12" }] }, HOJE)).toEqual({
      ok: false,
      erro: "Cada medida deve ter ponto (texto) e valor (número).",
    });
    expect(lerAvaliacao({ data: HOJE, pesoKg: 80, observacao: 3 }, HOJE)).toEqual({
      ok: false,
      erro: "A observação deve ser um texto.",
    });
  });

  it("repassa a validação do domain", () => {
    expect(lerAvaliacao({ data: "2026-12-20", pesoKg: 80 }, HOJE)).toEqual({
      ok: false,
      erro: "A data não pode ser no futuro.",
    });
    expect(lerAvaliacao({ data: HOJE, medidas: [{ ponto: "pescoco", valor: 40 }] }, HOJE)).toEqual({
      ok: false,
      erro: "Ponto de medida desconhecido: pescoco.",
    });
  });
});

describe("ehConflitoAvaliacao", () => {
  it("reconhece o erro do índice único, também dentro de cause", () => {
    const d1 = new Error("D1_ERROR: UNIQUE constraint failed: avaliacao.usuario_id, avaliacao.data: SQLITE_CONSTRAINT");
    expect(ehConflitoAvaliacao(d1)).toBe(true);
    expect(ehConflitoAvaliacao(new Error("Failed query", { cause: d1 }))).toBe(true);
    expect(ehConflitoAvaliacao(new Error("UNIQUE constraint failed: deload.usuario_id"))).toBe(false);
  });
});

const linha = (id: number, data: string, pesoKg: number | null, medidas: LinhaAvaliacao["medidas"]): LinhaAvaliacao => ({
  id,
  data,
  pesoKg,
  observacao: null,
  criadoEm: "2026-12-19 12:00:00",
  medidas,
});

describe("montarAvaliacoes", () => {
  it("ordena por data e compara com a anterior por data, não pela criação", () => {
    // A de id 3 foi criada por último, mas tem a data mais antiga.
    const linhas = [
      linha(1, "2026-11-01", 83, [
        { ponto: "triceps", valor: 14 },
        { ponto: "abdominal", valor: 24 },
        { ponto: "coxa", valor: 20 },
      ]),
      linha(2, "2026-12-15", 82.4, [
        { ponto: "cintura", valor: 84 },
        { ponto: "abdominal", valor: 21.5 },
        { ponto: "triceps", valor: 13 },
      ]),
      linha(3, "2026-10-01", null, [{ ponto: "triceps", valor: 15 }]),
    ];
    const [maisRecente, meio, maisAntiga] = montarAvaliacoes(linhas);
    expect([maisRecente!.id, meio!.id, maisAntiga!.id]).toEqual([2, 1, 3]);

    expect(maisRecente!.medidas.map((m) => m.ponto)).toEqual(["triceps", "abdominal", "cintura"]);
    expect(maisRecente!.medidas[0]).toEqual({ ponto: "triceps", nome: "Tríceps", tipo: "dobra", unidade: "mm", valor: 13 });
    expect(maisRecente!.somaDobras).toEqual({ soma: 34.5, pontos: 2 });
    expect(maisRecente!.comparacao).toEqual({
      somaDobras: { atual: 34.5, anterior: 38, pontos: 2 },
      diferencas: [
        { ponto: "triceps", nome: "Tríceps", tipo: "dobra", unidade: "mm", valor: -1 },
        { ponto: "abdominal", nome: "Abdominal", tipo: "dobra", unidade: "mm", valor: -2.5 },
      ],
      diferencaPeso: -0.6,
    });

    expect(meio!.comparacao).toEqual({
      somaDobras: { atual: 14, anterior: 15, pontos: 1 },
      diferencas: [{ ponto: "triceps", nome: "Tríceps", tipo: "dobra", unidade: "mm", valor: -1 }],
      diferencaPeso: null,
    });
    expect(maisAntiga!.comparacao).toBeNull();
  });
});
