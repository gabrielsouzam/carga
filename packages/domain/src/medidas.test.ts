import { describe, expect, it } from "vitest";
import {
  type Avaliacao,
  CATALOGO_PONTOS,
  type DadosAvaliacao,
  PONTOS,
  anteriorPorData,
  compararAvaliacoes,
  lembreteMedidas,
  ordenarMedidas,
  somaDobras,
  somaDobrasEmTodas,
  validarAvaliacao,
} from "./medidas";

const HOJE = "2026-12-19";
const valida: DadosAvaliacao = {
  data: HOJE,
  pesoKg: 82.4,
  medidas: [
    { ponto: "triceps", valor: 12.5 },
    { ponto: "cintura", valor: 84 },
  ],
};

describe("catálogo de pontos", () => {
  it("tem 9 dobras em mm e depois 10 circunferências em cm", () => {
    const tipos = PONTOS.map((p) => CATALOGO_PONTOS[p].tipo);
    expect(tipos.slice(0, 9).every((t) => t === "dobra")).toBe(true);
    expect(tipos.slice(9).every((t) => t === "circunferencia")).toBe(true);
    expect(PONTOS).toHaveLength(19);
    for (const p of PONTOS) {
      const c = CATALOGO_PONTOS[p];
      expect(c.unidade, p).toBe(c.tipo === "dobra" ? "mm" : "cm");
      expect(c.codigo).toBe(p);
    }
  });
});

describe("validarAvaliacao", () => {
  it("aceita uma avaliação válida, só com peso ou só com medidas", () => {
    expect(validarAvaliacao(valida, HOJE)).toBeNull();
    expect(validarAvaliacao({ ...valida, medidas: [] }, HOJE)).toBeNull();
    expect(validarAvaliacao({ ...valida, pesoKg: null }, HOJE)).toBeNull();
  });

  it("recusa avaliação vazia", () => {
    expect(validarAvaliacao({ data: HOJE, pesoKg: null, medidas: [] }, HOJE)).toBe(
      "Informe o peso ou pelo menos uma medida.",
    );
  });

  it("recusa data inválida e data no futuro, aceita o passado", () => {
    expect(validarAvaliacao({ ...valida, data: "2026-02-30" }, HOJE)).toBe("Data inválida. Use AAAA-MM-DD.");
    expect(validarAvaliacao({ ...valida, data: "2026-12-20" }, HOJE)).toBe("A data não pode ser no futuro.");
    expect(validarAvaliacao({ ...valida, data: "2025-06-01" }, HOJE)).toBeNull();
  });

  it("dobra de 1 a 80 mm", () => {
    const com = (valor: number) => validarAvaliacao({ ...valida, medidas: [{ ponto: "triceps", valor }] }, HOJE);
    expect(com(0.5)).toBe("A dobra Tríceps deve ficar entre 1 e 80 mm.");
    expect(com(81)).toBe("A dobra Tríceps deve ficar entre 1 e 80 mm.");
    expect(com(1)).toBeNull();
    expect(com(80)).toBeNull();
  });

  it("circunferência de 10 a 200 cm", () => {
    const com = (valor: number) => validarAvaliacao({ ...valida, medidas: [{ ponto: "cintura", valor }] }, HOJE);
    expect(com(9)).toBe("A circunferência Cintura deve ficar entre 10 e 200 cm.");
    expect(com(201)).toBe("A circunferência Cintura deve ficar entre 10 e 200 cm.");
    expect(com(10)).toBeNull();
    expect(com(200)).toBeNull();
  });

  it("peso de 30 a 250 kg", () => {
    expect(validarAvaliacao({ ...valida, pesoKg: 29.9 }, HOJE)).toBe("O peso deve ficar entre 30 e 250 kg.");
    expect(validarAvaliacao({ ...valida, pesoKg: 250.1 }, HOJE)).toBe("O peso deve ficar entre 30 e 250 kg.");
    expect(validarAvaliacao({ ...valida, pesoKg: Number.NaN }, HOJE)).toBe("O peso deve ficar entre 30 e 250 kg.");
    expect(validarAvaliacao({ ...valida, pesoKg: 30 }, HOJE)).toBeNull();
  });

  it("recusa ponto fora do catálogo", () => {
    expect(validarAvaliacao({ ...valida, medidas: [{ ponto: "pescoco", valor: 40 }] }, HOJE)).toBe(
      "Ponto de medida desconhecido: pescoco.",
    );
  });

  it("recusa ponto repetido", () => {
    const medidas = [
      { ponto: "triceps", valor: 12 },
      { ponto: "triceps", valor: 13 },
    ];
    expect(validarAvaliacao({ ...valida, medidas }, HOJE)).toBe("Tríceps aparece mais de uma vez.");
  });

  it("aceita uma casa decimal e recusa duas", () => {
    expect(validarAvaliacao({ ...valida, medidas: [{ ponto: "triceps", valor: 12.3 }] }, HOJE)).toBeNull();
    expect(validarAvaliacao({ ...valida, medidas: [{ ponto: "triceps", valor: 12.35 }] }, HOJE)).toBe(
      "Use no máximo uma casa decimal em Tríceps.",
    );
    expect(validarAvaliacao({ ...valida, pesoKg: 82.45 }, HOJE)).toBe("Use no máximo uma casa decimal no peso.");
    // 0,1 + 0,2 não é exatamente 0,3 em ponto flutuante, mas tem uma casa.
    expect(validarAvaliacao({ ...valida, pesoKg: 80.1 + 0.2 }, HOJE)).toBeNull();
  });
});

const av = (id: number, data: string, pesoKg: number | null, medidas: Avaliacao["medidas"]): Avaliacao & { id: number } => ({
  id,
  data,
  pesoKg,
  medidas,
});

describe("somaDobras e compararAvaliacoes", () => {
  const anterior = av(1, "2026-11-01", 83, [
    { ponto: "peitoral", valor: 10 },
    { ponto: "axilar_media", valor: 12 },
    { ponto: "triceps", valor: 14 },
    { ponto: "subescapular", valor: 16 },
    { ponto: "abdominal", valor: 24 },
    { ponto: "suprailiaca", valor: 18 },
    { ponto: "coxa", valor: 20 },
    { ponto: "cintura", valor: 86 },
  ]);
  const atual = av(2, "2026-12-15", 82.4, [
    { ponto: "triceps", valor: 13 },
    { ponto: "abdominal", valor: 21.5 },
    { ponto: "biceps", valor: 6 },
    { ponto: "cintura", valor: 84.5 },
    { ponto: "quadril", valor: 99 },
  ]);

  it("somaDobras de uma avaliação ignora as circunferências", () => {
    expect(somaDobras(anterior.medidas)).toEqual({ soma: 114, pontos: 7 });
    expect(somaDobras([{ ponto: "cintura", valor: 80 }])).toEqual({ soma: 0, pontos: 0 });
  });

  it("soma só as dobras medidas nas duas", () => {
    const c = compararAvaliacoes(atual, anterior);
    expect(c.somaDobras).toEqual({ atual: 34.5, anterior: 38, pontos: 2 });
  });

  it("sem dobra em comum, não há soma comparada", () => {
    const so = av(3, "2026-12-16", null, [{ ponto: "peitoral", valor: 9 }]);
    const outra = av(4, "2026-12-17", null, [{ ponto: "coxa", valor: 19 }]);
    expect(compararAvaliacoes(outra, so).somaDobras).toBeNull();
  });

  it("sem anterior, não há comparação", () => {
    expect(compararAvaliacoes(atual, null)).toEqual({ somaDobras: null, diferencas: [], diferencaPeso: null });
  });

  it("diferença por ponto em comum, na ordem do catálogo, e de peso", () => {
    const c = compararAvaliacoes(atual, anterior);
    expect(c.diferencas).toEqual([
      { ponto: "triceps", valor: -1 },
      { ponto: "abdominal", valor: -2.5 },
      { ponto: "cintura", valor: -1.5 },
    ]);
    expect(c.diferencaPeso).toBe(-0.6);
  });

  it("sem peso em uma das duas, não há diferença de peso", () => {
    expect(compararAvaliacoes({ ...atual, pesoKg: null }, anterior).diferencaPeso).toBeNull();
  });
});

describe("anteriorPorData", () => {
  it("usa a data, não a ordem de criação", () => {
    // A de id 3 foi lançada por último, mas é a mais antiga.
    const lista = [av(1, "2026-11-01", 83, []), av(2, "2026-12-15", 82, []), av(3, "2026-10-01", 84, [])];
    expect(anteriorPorData(lista, lista[1]!)?.id).toBe(1);
    expect(anteriorPorData(lista, lista[0]!)?.id).toBe(3);
    expect(anteriorPorData(lista, lista[2]!)).toBeNull();
  });
});

describe("ordenarMedidas", () => {
  it("põe na ordem do catálogo", () => {
    const m = ordenarMedidas([
      { ponto: "panturrilha_e", valor: 38 },
      { ponto: "peitoral", valor: 9 },
      { ponto: "cintura", valor: 84 },
    ]);
    expect(m.map((x) => x.ponto)).toEqual(["peitoral", "cintura", "panturrilha_e"]);
  });
});

describe("lembreteMedidas", () => {
  it("sem avaliação, não há lembrete", () => {
    expect(lembreteMedidas(null, HOJE)).toBeNull();
  });

  it("nada com 5 semanas, aparece com 6", () => {
    expect(lembreteMedidas("2026-11-14", HOJE)).toBeNull(); // 35 dias
    expect(lembreteMedidas("2026-11-08", HOJE)).toBeNull(); // 41 dias
    expect(lembreteMedidas("2026-11-07", HOJE)).toBe("Hora de refazer as medidas"); // 42 dias
    expect(lembreteMedidas("2026-06-01", HOJE)).toBe("Hora de refazer as medidas");
  });
});

describe("somaDobrasEmTodas", () => {
  const av = (data: string, medidas: [string, number][]): Avaliacao => ({
    data,
    pesoKg: null,
    medidas: medidas.map(([ponto, valor]) => ({ ponto: ponto as Avaliacao["medidas"][number]["ponto"], valor })),
  });

  it("soma só as dobras presentes em todas as avaliações, em ordem de data", () => {
    const r = somaDobrasEmTodas([
      av("2026-12-01", [["triceps", 12], ["abdominal", 20], ["coxa", 15], ["peitoral", 10], ["cintura", 84]]),
      av("2026-10-01", [["triceps", 14], ["abdominal", 22], ["coxa", 16]]),
      av("2026-11-01", [["triceps", 13], ["abdominal", 21], ["coxa", 15.5], ["suprailiaca", 9]]),
    ]);
    expect(r).toEqual({
      pontos: ["triceps", "abdominal", "coxa"],
      serie: [
        { data: "2026-10-01", soma: 52 },
        { data: "2026-11-01", soma: 49.5 },
        { data: "2026-12-01", soma: 47 },
      ],
    });
  });

  it("circunferências não entram na soma, mesmo presentes em todas", () => {
    const r = somaDobrasEmTodas([av("2026-10-01", [["triceps", 10], ["cintura", 80]]), av("2026-11-01", [["triceps", 11], ["cintura", 81]])]);
    expect(r?.pontos).toEqual(["triceps"]);
    expect(r?.serie.map((s) => s.soma)).toEqual([10, 11]);
  });

  it("sem dobra comum a todas, devolve null", () => {
    expect(
      somaDobrasEmTodas([
        av("2026-10-01", [["triceps", 10]]),
        av("2026-11-01", [["triceps", 11], ["coxa", 15]]),
        av("2026-12-01", [["coxa", 14]]),
      ]),
    ).toBeNull();
  });

  it("com menos de 2 avaliações, devolve null", () => {
    expect(somaDobrasEmTodas([av("2026-10-01", [["triceps", 10]])])).toBeNull();
    expect(somaDobrasEmTodas([])).toBeNull();
  });
});
