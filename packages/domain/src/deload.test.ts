import { describe, expect, it } from "vitest";
import {
  avisoDeload,
  avisoPorQueda,
  avisoPorTempo,
  cargasDaSemana,
  emSemanaDeload,
  inicioContagem,
  metaDaSemana,
  type SerieParaQueda,
  semanaComQueda,
  semanaDeloadPermitida,
  semanasDaQueda,
  seriesNoDeload,
} from "./deload";
import type { TipoCarga } from "./tipos";

// 2026-12-19 é um sábado; a semana atual começa em 2026-12-14.
const HOJE = "2026-12-19";
const ATUAL = "2026-12-14";

/** Segunda-feira n semanas antes da semana atual. */
const semanasAtras = (n: number) => {
  const d = new Date(Date.UTC(2026, 11, 14 - 7 * n));
  return d.toISOString().slice(0, 10);
};
/** Uma data (quarta) dentro da semana que começa na segunda dada. */
const quartaDe = (segunda: string) => {
  const d = new Date(`${segunda}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 2);
  return d.toISOString().slice(0, 10);
};
/** Datas finalizadas: uma por semana, nas n semanas completas antes da atual. */
const umaPorSemana = (n: number) => Array.from({ length: n }, (_, i) => quartaDe(semanasAtras(i + 1)));

const semDeload = new Set<string>();

describe("meta na semana de deload", () => {
  it("metade das séries, arredondando para cima", () => {
    expect(seriesNoDeload(3)).toBe(2);
    expect(seriesNoDeload(2)).toBe(1);
    expect(seriesNoDeload(1)).toBe(1);
    expect(seriesNoDeload(4)).toBe(2);
  });

  it("muda só as séries, e só no deload", () => {
    const meta = { series: 3, repsMin: 8, repsMax: 12, rirMin: 1, rirMax: 2 };
    expect(metaDaSemana(meta, true)).toEqual({ ...meta, series: 2 });
    expect(metaDaSemana(meta, false)).toEqual(meta);
  });

  it("a semana de uma data é deload pela segunda-feira dela", () => {
    const deloads = new Set([ATUAL]);
    expect(emSemanaDeload("2026-12-14", deloads)).toBe(true);
    expect(emSemanaDeload("2026-12-20", deloads)).toBe(true);
    expect(emSemanaDeload("2026-12-21", deloads)).toBe(false);
    expect(emSemanaDeload("2026-12-13", deloads)).toBe(false);
  });
});

describe("semanaDeloadPermitida", () => {
  it("aceita a semana atual e a próxima", () => {
    expect(semanaDeloadPermitida("2026-12-14", HOJE)).toBeNull();
    expect(semanaDeloadPermitida("2026-12-21", HOJE)).toBeNull();
  });

  it("recusa data inválida, que não é segunda, passada ou além da próxima", () => {
    expect(semanaDeloadPermitida("2026-12-32", HOJE)).toMatch(/data/);
    expect(semanaDeloadPermitida("2026-12-15", HOJE)).toMatch(/segunda/);
    expect(semanaDeloadPermitida("2026-12-07", HOJE)).toMatch(/passou/);
    expect(semanaDeloadPermitida("2026-12-28", HOJE)).toMatch(/próxima/);
  });
});

describe("aviso por tempo", () => {
  const ciclo = semanasAtras(10);

  it("5 semanas completas sem aviso, 6 com Considere, 8 com Hora", () => {
    const comecoHa = (n: number) => ({ hoje: HOJE, cicloInicio: semanasAtras(n), deloads: semDeload });
    expect(avisoPorTempo({ ...comecoHa(5), datasFinalizadas: umaPorSemana(5) })).toBeNull();
    expect(avisoPorTempo({ ...comecoHa(6), datasFinalizadas: umaPorSemana(6) })).toBe("considere");
    expect(avisoPorTempo({ ...comecoHa(7), datasFinalizadas: umaPorSemana(7) })).toBe("considere");
    expect(avisoPorTempo({ ...comecoHa(8), datasFinalizadas: umaPorSemana(8) })).toBe("hora");
  });

  it("sem deload, conta a partir do início do ciclo", () => {
    // Treinou 10 semanas, mas o ciclo atual começou há 5.
    expect(
      avisoPorTempo({ hoje: HOJE, cicloInicio: semanasAtras(5), deloads: semDeload, datasFinalizadas: umaPorSemana(10) }),
    ).toBeNull();
    // Ciclo começando no meio de uma semana conta a semana inteira.
    expect(
      avisoPorTempo({ hoje: HOJE, cicloInicio: quartaDe(semanasAtras(6)), deloads: semDeload, datasFinalizadas: umaPorSemana(10) }),
    ).toBe("considere");
  });

  it("a contagem recomeça depois de um deload", () => {
    const deloads = new Set([semanasAtras(4)]);
    expect(inicioContagem(ciclo, deloads, HOJE)).toBe(semanasAtras(3));
    expect(avisoPorTempo({ hoje: HOJE, cicloInicio: ciclo, deloads, datasFinalizadas: umaPorSemana(10) })).toBeNull();
    const antigo = new Set([semanasAtras(7)]);
    expect(avisoPorTempo({ hoje: HOJE, cicloInicio: ciclo, deloads: antigo, datasFinalizadas: umaPorSemana(10) })).toBe(
      "considere",
    );
  });

  it("um deload anterior ao ciclo atual não volta a contagem para antes do ciclo", () => {
    const deloads = new Set([semanasAtras(20)]);
    expect(inicioContagem(semanasAtras(3), deloads, HOJE)).toBe(semanasAtras(3));
  });

  it("semana sem treino não conta", () => {
    const datas = umaPorSemana(7).filter((_, i) => i !== 2);
    expect(avisoPorTempo({ hoje: HOJE, cicloInicio: semanasAtras(7), deloads: semDeload, datasFinalizadas: datas })).toBe(
      "considere",
    );
    const menos = umaPorSemana(6).filter((_, i) => i !== 2);
    expect(avisoPorTempo({ hoje: HOJE, cicloInicio: semanasAtras(6), deloads: semDeload, datasFinalizadas: menos })).toBeNull();
  });

  it("a semana atual não conta como completa", () => {
    const datas = [...umaPorSemana(5), HOJE];
    expect(avisoPorTempo({ hoje: HOJE, cicloInicio: semanasAtras(5), deloads: semDeload, datasFinalizadas: datas })).toBeNull();
  });

  it("sem aviso na semana de deload, na seguinte e com a próxima já marcada", () => {
    const base = { hoje: HOJE, cicloInicio: ciclo, datasFinalizadas: umaPorSemana(10) };
    expect(avisoPorTempo({ ...base, deloads: new Set([ATUAL]) })).toBeNull();
    expect(avisoPorTempo({ ...base, deloads: new Set([semanasAtras(1)]) })).toBeNull();
    expect(avisoPorTempo({ ...base, deloads: new Set(["2026-12-21"]) })).toBeNull();
  });
});

let proximoId = 1;
/** Uma sessão finalizada numa data, com uma série por exercício: [exercicioId, carga, tipo?]. */
function sessao(data: string, cargas: [number, number, TipoCarga?][]): SerieParaQueda[] {
  const sessaoId = proximoId++;
  return cargas.map(([exercicioId, carga, tipoCarga = "normal"]) => ({
    sessaoId,
    data,
    criadoEm: `${data} 10:00:00`,
    exercicioId,
    tipoCarga,
    carga,
    lado: null,
  }));
}

describe("semana com queda", () => {
  it("compara a última sessão da semana de cada exercício", () => {
    const series = [
      ...sessao("2026-12-01", [[1, 50]]),
      ...sessao("2026-12-05", [[1, 40]]),
    ];
    expect(cargasDaSemana(series).get(1)).toEqual({ carga: 40, tipoCarga: "normal" });
  });

  it("usa cargaDaSessao: a menor carga, ou a maior assistência", () => {
    const series: SerieParaQueda[] = [
      ...sessao("2026-12-01", [[1, 50], [1, 45], [2, 20, "assistida"], [2, 25, "assistida"]]),
    ];
    const cargas = cargasDaSemana(series);
    expect(cargas.get(1)!.carga).toBe(45);
    expect(cargas.get(2)!.carga).toBe(25);
  });

  const mapa = (xs: [number, number, TipoCarga?][]) =>
    new Map(xs.map(([id, carga, tipoCarga = "normal"]) => [id, { carga, tipoCarga }]));

  it("queda com metade ou mais dos comparáveis, com pelo menos 3", () => {
    const anterior = mapa([[1, 50], [2, 30], [3, 20], [4, 10]]);
    expect(semanaComQueda(mapa([[1, 45], [2, 25], [3, 20], [4, 10]]), anterior)).toBe(true);
    expect(semanaComQueda(mapa([[1, 45], [2, 30], [3, 20], [4, 10]]), anterior)).toBe(false);
  });

  it("menos de 3 comparáveis não conta", () => {
    const anterior = mapa([[1, 50], [2, 30], [5, 10]]);
    expect(semanaComQueda(mapa([[1, 45], [2, 25], [9, 10]]), anterior)).toBe(false);
  });

  it("na carga assistida, cair é a assistência subir", () => {
    const anterior = mapa([[1, 20, "assistida"], [2, 30], [3, 20]]);
    expect(semanaComQueda(mapa([[1, 25, "assistida"], [2, 30], [3, 15]]), anterior)).toBe(true);
    expect(semanaComQueda(mapa([[1, 15, "assistida"], [2, 30], [3, 15]]), anterior)).toBe(false);
  });
});

describe("aviso por queda", () => {
  const w1 = semanasAtras(1);
  const w2 = semanasAtras(2);
  const w3 = semanasAtras(3);
  const w4 = semanasAtras(4);
  const tres = (base: number): [number, number][] => [[1, base], [2, base - 10], [3, base - 20]];

  it("semanas avaliadas: a passada e a retrasada, com as anteriores", () => {
    expect(semanasDaQueda(HOJE, semDeload)).toEqual([
      { semana: w1, anterior: w2 },
      { semana: w2, anterior: w3 },
    ]);
  });

  it("duas semanas com queda geram aviso; uma só não gera", () => {
    const series = [...sessao(quartaDe(w3), tres(60)), ...sessao(quartaDe(w2), tres(55)), ...sessao(quartaDe(w1), tres(50))];
    expect(avisoPorQueda(HOJE, semDeload, series)).toBe(true);
    const uma = [...sessao(quartaDe(w3), tres(60)), ...sessao(quartaDe(w2), tres(60)), ...sessao(quartaDe(w1), tres(50))];
    expect(avisoPorQueda(HOJE, semDeload, uma)).toBe(false);
  });

  it("a semana atual não conta", () => {
    const series = [...sessao(quartaDe(w2), tres(60)), ...sessao(quartaDe(w1), tres(55)), ...sessao(HOJE, tres(50))];
    expect(avisoPorQueda(HOJE, semDeload, series)).toBe(false);
  });

  it("semana sem treino quebra a sequência", () => {
    const series = [...sessao(quartaDe(w4), tres(60)), ...sessao(quartaDe(w3), tres(55)), ...sessao(quartaDe(w1), tres(50))];
    expect(avisoPorQueda(HOJE, semDeload, series)).toBe(false);
  });

  it("semana de deload não serve de semana anterior: compara com a de antes", () => {
    // Deload na W3: a W2, logo depois dele, é comparada com a W4, de antes do deload.
    const deloads = new Set([w3]);
    expect(semanasDaQueda(HOJE, deloads)).toEqual([
      { semana: w1, anterior: w2 },
      { semana: w2, anterior: w4 },
    ]);
    const series = [
      ...sessao(quartaDe(w4), tres(60)),
      ...sessao(quartaDe(w3), tres(30)),
      ...sessao(quartaDe(w2), tres(55)),
      ...sessao(quartaDe(w1), tres(50)),
    ];
    expect(avisoPorQueda(HOJE, deloads, series)).toBe(true);
    // Sem pular o deload, a W2 (55) teria subido em relação à W3 (30).
    expect(avisoPorQueda(HOJE, semDeload, series)).toBe(false);
  });

  it("semana de deload não é avaliada", () => {
    const series = [...sessao(quartaDe(w3), tres(60)), ...sessao(quartaDe(w2), tres(55)), ...sessao(quartaDe(w1), tres(50))];
    expect(avisoPorQueda(HOJE, new Set([w1]), series)).toBe(false);
    expect(avisoPorQueda(HOJE, new Set([w2]), series)).toBe(false);
  });

  it("quedas de antes do último deload não contam", () => {
    // Deload na retrasada (W2 = deload): W1 é a única semana depois dele.
    expect(semanasDaQueda(HOJE, new Set([w2]))).toBeNull();
  });
});

describe("avisoDeload", () => {
  const w1 = semanasAtras(1);
  const w2 = semanasAtras(2);
  const w3 = semanasAtras(3);
  const tres = (base: number): [number, number][] => [[1, base], [2, base - 10], [3, base - 20]];
  const quedas = [...sessao(quartaDe(w3), tres(60)), ...sessao(quartaDe(w2), tres(55)), ...sessao(quartaDe(w1), tres(50))];

  it("sem aviso nenhum", () => {
    expect(
      avisoDeload({ hoje: HOJE, cicloInicio: semanasAtras(3), deloads: semDeload, datasFinalizadas: umaPorSemana(3), seriesFinalizadas: [] }),
    ).toBeNull();
  });

  it("queda vem antes de Considere; Hora vem antes de queda", () => {
    const base = { hoje: HOJE, deloads: semDeload, seriesFinalizadas: quedas };
    expect(avisoDeload({ ...base, cicloInicio: semanasAtras(6), datasFinalizadas: umaPorSemana(6) })).toEqual({
      tipo: "queda",
      texto: "As cargas caíram por 2 semanas. Considere uma semana de deload.",
    });
    expect(avisoDeload({ ...base, cicloInicio: semanasAtras(8), datasFinalizadas: umaPorSemana(8) })?.tipo).toBe("hora");
    expect(
      avisoDeload({ ...base, cicloInicio: semanasAtras(6), datasFinalizadas: umaPorSemana(6), seriesFinalizadas: [] }),
    ).toEqual({ tipo: "considere", texto: "Considere uma semana de deload" });
  });

  it("nada na semana de deload nem com a próxima marcada", () => {
    const base = { hoje: HOJE, cicloInicio: semanasAtras(8), datasFinalizadas: umaPorSemana(8), seriesFinalizadas: quedas };
    expect(avisoDeload({ ...base, deloads: new Set([ATUAL]) })).toBeNull();
    expect(avisoDeload({ ...base, deloads: new Set(["2026-12-21"]) })).toBeNull();
  });
});
