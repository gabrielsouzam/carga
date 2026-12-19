import { describe, expect, it } from "vitest";
import { type DadosAtividade, atividadePlanejada, dataValida, ritmoSegPorKm, validarAtividade } from "./atividades";

const HOJE = "2026-12-19";
const corrida: DadosAtividade = { tipo: "corrida", data: HOJE, duracaoMin: 28, distanciaKm: 5.2, esforco: 6 };
const futebol: DadosAtividade = { tipo: "futebol", data: "2026-12-17", duracaoMin: 90, distanciaKm: null, esforco: null };

describe("validarAtividade", () => {
  it("aceita uma corrida e um futebol válidos", () => {
    expect(validarAtividade(corrida, HOJE)).toBeNull();
    expect(validarAtividade(futebol, HOJE)).toBeNull();
  });

  it("aceita corrida sem distância e sem esforço", () => {
    expect(validarAtividade({ ...corrida, distanciaKm: null, esforco: null }, HOJE)).toBeNull();
  });

  it("recusa tipo desconhecido", () => {
    expect(validarAtividade({ ...corrida, tipo: "natacao" as never }, HOJE)).toBe("O tipo deve ser corrida ou futebol.");
  });

  it("recusa data inválida ou inexistente", () => {
    for (const data of ["", "19/12/2026", "2026-2-30", "2026-02-30", "2026-13-01"]) {
      expect(validarAtividade({ ...corrida, data }, HOJE), data).toBe("Data inválida. Use AAAA-MM-DD.");
    }
  });

  it("recusa data no futuro, mas aceita hoje e o passado", () => {
    expect(validarAtividade({ ...corrida, data: "2026-12-20" }, HOJE)).toBe("A data não pode ser no futuro.");
    expect(validarAtividade({ ...corrida, data: HOJE }, HOJE)).toBeNull();
    expect(validarAtividade({ ...corrida, data: "2025-01-01" }, HOJE)).toBeNull();
  });

  it("exige duração inteira de 1 a 600 minutos", () => {
    const msg = "A duração deve ser um número inteiro de 1 a 600 minutos.";
    for (const d of [0, -5, 601, 28.5, Number.NaN]) {
      expect(validarAtividade({ ...corrida, duracaoMin: d }, HOJE), String(d)).toBe(msg);
    }
    expect(validarAtividade({ ...corrida, duracaoMin: 1 }, HOJE)).toBeNull();
    expect(validarAtividade({ ...corrida, duracaoMin: 600 }, HOJE)).toBeNull();
  });

  it("exige distância maior que 0 e até 100 km", () => {
    const msg = "A distância deve ser maior que 0 e no máximo 100 km.";
    for (const d of [0, -1, 100.1, Number.POSITIVE_INFINITY]) {
      expect(validarAtividade({ ...corrida, distanciaKm: d }, HOJE), String(d)).toBe(msg);
    }
    expect(validarAtividade({ ...corrida, distanciaKm: 100 }, HOJE)).toBeNull();
    expect(validarAtividade({ ...corrida, distanciaKm: 0.1 }, HOJE)).toBeNull();
  });

  it("recusa distância no futebol", () => {
    expect(validarAtividade({ ...futebol, distanciaKm: 8 }, HOJE)).toBe("O futebol não tem distância.");
  });

  it("exige esforço inteiro de 0 a 10", () => {
    const msg = "O esforço deve ser um número inteiro de 0 a 10.";
    for (const e of [-1, 11, 5.5]) {
      expect(validarAtividade({ ...corrida, esforco: e }, HOJE), String(e)).toBe(msg);
    }
    expect(validarAtividade({ ...corrida, esforco: 0 }, HOJE)).toBeNull();
    expect(validarAtividade({ ...corrida, esforco: 10 }, HOJE)).toBeNull();
  });
});

describe("dataValida", () => {
  it("aceita só datas reais no formato YYYY-MM-DD", () => {
    expect(dataValida("2028-02-29")).toBe(true);
    expect(dataValida("2027-02-29")).toBe(false);
    expect(dataValida("2026-12-1")).toBe(false);
  });
});

describe("ritmoSegPorKm", () => {
  it("devolve os segundos por km, arredondados", () => {
    // 28 min / 5,2 km = 323,08 s/km, ou 5:23/km.
    expect(ritmoSegPorKm(28, 5.2)).toBe(323);
    expect(ritmoSegPorKm(50, 10)).toBe(300);
  });

  it("sem distância não há ritmo", () => {
    expect(ritmoSegPorKm(28, null)).toBeNull();
    expect(ritmoSegPorKm(28, 0)).toBeNull();
  });
});

describe("atividadePlanejada", () => {
  it("quarta é corrida, quinta é futebol, domingo é descanso", () => {
    expect(atividadePlanejada(3)).toBe("corrida");
    expect(atividadePlanejada(4)).toBe("futebol");
    expect(atividadePlanejada(0)).toBe("descanso");
  });

  it("os outros dias são de musculação (null)", () => {
    for (const d of [1, 2, 5, 6]) expect(atividadePlanejada(d)).toBeNull();
  });
});
