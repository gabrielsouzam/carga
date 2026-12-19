import { describe, expect, it } from "vitest";
import type { RespostaHistoricoVolume, RespostaVolume, VolumeResposta } from "../worker/api/tipos";
import {
  TEXTO_SEMANA_VAZIA,
  barraVolume,
  graficoVolume,
  opcoesMusculo,
  volumeVisivel,
  intervaloSemana,
  navegacaoSemana,
  semanaVazia,
  textoDiretasIndiretas,
  textoVolume,
} from "./estado-volume";

const v = (diretas: number, indiretas: number): VolumeResposta => ({ diretas, indiretas, total: diretas + indiretas / 2 });

describe("intervaloSemana", () => {
  it("no mesmo mês", () => {
    expect(intervaloSemana("2026-12-14")).toBe("14 a 20 de dezembro");
  });

  it("virando o mês", () => {
    expect(intervaloSemana("2026-11-30")).toBe("30 de novembro a 6 de dezembro");
  });

  it("virando o ano, com os anos", () => {
    expect(intervaloSemana("2026-12-28")).toBe("28 de dezembro de 2026 a 3 de janeiro de 2027");
  });
});

describe("textoVolume", () => {
  it("usa vírgula decimal", () => {
    expect(textoVolume(v(6, 3), v(10, 0))).toBe("7,5 de 10");
    expect(textoVolume(v(4, 11), v(4, 11))).toBe("9,5 de 9,5");
    expect(textoVolume(v(0, 0), v(6, 0))).toBe("0 de 6");
  });
});

describe("textoDiretasIndiretas", () => {
  it("plural e singular", () => {
    expect(textoDiretasIndiretas(v(6, 3))).toBe("6 diretas · 3 indiretas");
    expect(textoDiretasIndiretas(v(1, 1))).toBe("1 direta · 1 indireta");
    expect(textoDiretasIndiretas(v(0, 0))).toBe("0 diretas · 0 indiretas");
  });
});

describe("barraVolume", () => {
  it("até o planejado, a parte em destaque é a fração feita", () => {
    expect(barraVolume(7.5, 10)).toEqual({ destaque: 0.75, excedente: 0 });
    expect(barraVolume(0, 10)).toEqual({ destaque: 0, excedente: 0 });
    expect(barraVolume(10, 10)).toEqual({ destaque: 1, excedente: 0 });
  });

  it("acima do planejado, a barra escala pelo feito e o excesso fica neutro", () => {
    expect(barraVolume(12, 8)).toEqual({ destaque: 8 / 12, excedente: 4 / 12 });
  });

  it("sem planejado, o que foi feito fica todo neutro", () => {
    expect(barraVolume(3, 0)).toEqual({ destaque: 0, excedente: 1 });
    expect(barraVolume(0, 0)).toEqual({ destaque: 0, excedente: 0 });
  });
});

describe("navegacaoSemana", () => {
  it("na semana atual, não há seguinte", () => {
    expect(navegacaoSemana("2026-12-14", "2026-12-14")).toEqual({ anterior: "2026-12-07", seguinte: null });
  });

  it("numa semana passada, vai para a seguinte", () => {
    expect(navegacaoSemana("2026-11-30", "2026-12-14")).toEqual({ anterior: "2026-11-23", seguinte: "2026-12-07" });
  });
});

describe("semanaVazia", () => {
  const resp = (feito: VolumeResposta): Pick<RespostaVolume, "musculos"> => ({
    musculos: [
      { musculo: "peito", nome: "Peito", feito: v(0, 0), planejado: v(10, 0) },
      { musculo: "triceps", nome: "Tríceps", feito, planejado: v(4, 8) },
    ],
  });

  it("vazia sem nenhuma série feita, mesmo com planejado", () => {
    expect(semanaVazia(resp(v(0, 0)))).toBe(true);
    expect(TEXTO_SEMANA_VAZIA).toBe("Nenhuma série registrada nesta semana.");
  });

  it("uma série indireta já basta", () => {
    expect(semanaVazia(resp(v(0, 1)))).toBe(false);
  });
});

describe("gráfico de volume", () => {
  const semana = (inicio: string, feito: number, planejado: number | null, extra: { deload?: boolean; emAndamento?: boolean } = {}) => ({
    inicio,
    fim: inicio,
    deload: extra.deload ?? false,
    emAndamento: extra.emAndamento ?? false,
    musculos: [
      { musculo: "peito" as const, nome: "Peito", feito: v(feito, 0), planejado: planejado === null ? null : v(planejado, 0) },
      { musculo: "costas" as const, nome: "Costas", feito: v(0, 0), planejado: planejado === null ? null : v(9, 0) },
    ],
  });
  const r: RespostaHistoricoVolume = {
    semanas: [
      semana("2026-11-23", 5, null),
      semana("2026-11-30", 8, 8),
      semana("2026-12-07", 3, 4, { deload: true }),
      semana("2026-12-14", 2, 8, { emAndamento: true }),
    ],
  };

  it("opções de músculo na ordem da resposta, o primeiro é o padrão", () => {
    expect(opcoesMusculo(r)).toEqual([
      { musculo: "peito", nome: "Peito" },
      { musculo: "costas", nome: "Costas" },
    ]);
  });

  it("uma barra por semana, em ordem, com o planejado na linha fina e null antes do ciclo", () => {
    const pontos = graficoVolume(r, "peito");
    expect(pontos.map((p) => [p.x, p.y, p.extra])).toEqual([
      ["2026-11-23", 5, null],
      ["2026-11-30", 8, 8],
      ["2026-12-07", 3, 4],
      ["2026-12-14", 2, 8],
    ]);
  });

  it("deload vazado e textos com deload e em andamento", () => {
    const pontos = graficoVolume(r, "peito");
    expect(pontos.map((p) => p.vazado)).toEqual([false, false, true, false]);
    expect(pontos.map((p) => p.texto)).toEqual([
      "23/11 · 5 séries",
      "30/11 · 8 de 8 séries",
      "07/12 · 3 de 4 séries · deload",
      "14/12 · 2 de 8 séries · em andamento",
    ]);
  });

  it("aparece com pelo menos 2 semanas com séries feitas", () => {
    expect(volumeVisivel(graficoVolume(r, "peito"))).toBe(true);
    expect(volumeVisivel(graficoVolume(r, "costas"))).toBe(false);
  });
});
