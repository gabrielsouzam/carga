import { describe, expect, it } from "vitest";
import {
  ALTURA_GRAFICO,
  LARGURA_GRAFICO,
  MARGENS_GRAFICO,
  type PontoGrafico,
  TEXTO_POUCOS_REGISTROS,
  dataEixo,
  escalaGrafico,
  formatarMinSeg,
  graficoVisivel,
  ticksY,
} from "./estado-grafico";

const p = (x: string, y: number, vazado = false): PontoGrafico => ({ x, y, vazado, texto: `${x} ${y}` });

describe("ticksY", () => {
  it("cobre o mínimo e o máximo com folga e usa valores redondos", () => {
    const t = ticksY(61.3, 68);
    expect(t.valores).toEqual([60, 65, 70]);
    expect(t.min).toBeLessThan(61.3);
    expect(t.max).toBeGreaterThan(68);
  });

  it("não começa em zero", () => {
    expect(ticksY(80, 90).min).toBeGreaterThan(0);
  });

  it("tem de 3 a 5 ticks em faixas variadas", () => {
    for (const [a, b] of [
      [0.5, 0.9],
      [12, 13],
      [61.3, 68],
      [100, 400],
      [3, 1000],
      [7.5, 7.75],
    ] as const) {
      const n = ticksY(a, b).valores.length;
      expect(n, `${a}–${b}`).toBeGreaterThanOrEqual(3);
      expect(n, `${a}–${b}`).toBeLessThanOrEqual(5);
    }
  });

  it("valores sem resíduo de ponto flutuante", () => {
    const t = ticksY(0.31, 0.47);
    for (const v of t.valores) expect(String(v).length).toBeLessThan(6);
  });

  it("com todos os valores iguais, o valor fica no meio da faixa", () => {
    const t = ticksY(60, 60);
    expect((t.min + t.max) / 2).toBe(60);
    expect(t.max).toBeGreaterThan(t.min);
  });

  it("com passos dados (segundos), usa só esses passos", () => {
    const t = ticksY(290, 340, { passos: [5, 10, 15, 30, 60, 120] });
    expect(t.valores.every((v) => v % 15 === 0 || v % 10 === 0)).toBe(true);
    expect(t.valores.length).toBeLessThanOrEqual(5);
  });

  it("nas barras, inclui o zero", () => {
    expect(ticksY(4, 10, { incluirZero: true }).min).toBe(0);
  });
});

describe("escalaGrafico", () => {
  const area = {
    x0: MARGENS_GRAFICO.esquerda,
    x1: LARGURA_GRAFICO - MARGENS_GRAFICO.direita,
    y0: MARGENS_GRAFICO.topo,
    y1: ALTURA_GRAFICO - MARGENS_GRAFICO.baixo,
  };

  it("eixo x proporcional às datas, não ao índice", () => {
    const e = escalaGrafico([p("2026-11-02", 60), p("2026-11-23", 62), p("2026-11-26", 64)]);
    const [a, b, c] = e.pontos.map((q) => q.cx);
    // 21 dias contra 3 dias.
    expect((b! - a!) / (c! - b!)).toBeCloseTo(7, 5);
    expect(a).toBe(area.x0);
    expect(c).toBe(area.x1);
  });

  it("o maior valor fica mais alto (cy menor) e tudo dentro da área", () => {
    const e = escalaGrafico([p("2026-11-02", 60), p("2026-11-09", 70)]);
    expect(e.pontos[1]!.cy).toBeLessThan(e.pontos[0]!.cy);
    for (const q of e.pontos) {
      expect(q.cy).toBeGreaterThan(area.y0);
      expect(q.cy).toBeLessThan(area.y1);
    }
  });

  it("com todos os valores iguais, a linha fica no meio, sem NaN", () => {
    const e = escalaGrafico([p("2026-11-02", 60), p("2026-11-09", 60), p("2026-11-16", 60)]);
    for (const q of e.pontos) expect(q.cy).toBeCloseTo((area.y0 + area.y1) / 2, 5);
    expect(e.caminho).not.toContain("NaN");
  });

  it("uma data só fica no meio do eixo x", () => {
    const e = escalaGrafico([p("2026-11-02", 60), p("2026-11-02", 61)]);
    expect(e.pontos[0]!.cx).toBeCloseTo((area.x0 + area.x1) / 2, 5);
  });

  it("o ponto vazado fica fora do caminho da linha", () => {
    const e = escalaGrafico([p("2026-11-02", 60), p("2026-11-09", 40, true), p("2026-11-16", 62)]);
    expect(e.caminho.match(/[ML]/g)).toEqual(["M", "L"]);
    const vazado = e.pontos[1]!;
    expect(e.caminho).not.toContain(`${vazado.cx.toFixed(1)},`);
    expect(vazado.vazado).toBe(true);
  });

  it("no máximo 4 rótulos de data, sem sobrepor", () => {
    const pontos = Array.from({ length: 30 }, (_, i) => p(`2026-${String(1 + Math.floor(i / 3)).padStart(2, "0")}-${String(1 + (i % 3) * 9).padStart(2, "0")}`, 60 + i));
    const e = escalaGrafico(pontos);
    expect(e.ticksX.length).toBeLessThanOrEqual(4);
    expect(e.ticksX.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < e.ticksX.length; i++) {
      expect(e.ticksX[i]!.px - e.ticksX[i - 1]!.px).toBeGreaterThanOrEqual(48);
    }
    expect(e.ticksX[0]!.rotulo).toBe("01/01");
  });

  it("datas próximas não geram rótulos sobrepostos", () => {
    const e = escalaGrafico([p("2026-01-01", 1), p("2026-01-02", 2), p("2026-03-01", 3)]);
    for (let i = 1; i < e.ticksX.length; i++) {
      expect(e.ticksX[i]!.px - e.ticksX[i - 1]!.px).toBeGreaterThanOrEqual(48);
    }
  });

  it("os ticks do eixo y ficam dentro da área, do menor (embaixo) para o maior", () => {
    const e = escalaGrafico([p("2026-11-02", 61.3), p("2026-11-09", 68)]);
    expect(e.ticksY.map((t) => t.valor)).toEqual([60, 65, 70]);
    expect(e.ticksY[0]!.py).toBeCloseTo(area.y1, 5);
    expect(e.ticksY[2]!.py).toBeCloseTo(area.y0, 5);
  });

  it("nas barras, as colunas ficam dentro da área e o planejado null não tem traço", () => {
    const pontos: PontoGrafico[] = ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23"].map((x, i) => ({
      x,
      y: 4 + i,
      texto: x,
      extra: i === 0 ? null : 8,
    }));
    const e = escalaGrafico(pontos, { barras: true });
    expect(e.larguraBarra).toBeGreaterThan(0);
    expect(e.pontos[0]!.cx - e.larguraBarra / 2).toBeGreaterThanOrEqual(area.x0);
    expect(e.pontos[3]!.cx + e.larguraBarra / 2).toBeLessThanOrEqual(area.x1);
    expect(e.base).toBeCloseTo(area.y1, 5);
    expect(e.pontos[0]!.cyExtra).toBeNull();
    expect(e.pontos[1]!.cyExtra).not.toBeNull();
    // As faixas se encostam: o planejado vira uma linha em degraus.
    expect(e.pontos[1]!.cx + e.larguraFaixa / 2).toBeCloseTo(e.pontos[2]!.cx - e.larguraFaixa / 2, 5);
    // O planejado (8) entra na faixa do eixo y.
    expect(e.ticksY.at(-1)!.valor).toBeGreaterThanOrEqual(8);
  });
});

describe("graficoVisivel", () => {
  it("com 0 ou 1 ponto na linha, não aparece", () => {
    expect(graficoVisivel([])).toBe(false);
    expect(graficoVisivel([p("2026-11-02", 60)])).toBe(false);
    expect(graficoVisivel([p("2026-11-02", 60), p("2026-11-09", 50, true)])).toBe(false);
    expect(graficoVisivel([p("2026-11-02", 60), p("2026-11-09", 62)])).toBe(true);
    expect(TEXTO_POUCOS_REGISTROS).toBe("Precisa de pelo menos 2 registros");
  });
});

describe("formatação", () => {
  it("formatarMinSeg", () => {
    expect(formatarMinSeg(307)).toBe("5:07");
    expect(formatarMinSeg(300)).toBe("5:00");
    expect(formatarMinSeg(359.6)).toBe("6:00");
    expect(formatarMinSeg(45)).toBe("0:45");
  });

  it("dataEixo em dd/mm", () => {
    expect(dataEixo("2026-03-07")).toBe("07/03");
  });
});
