import { describe, expect, it } from "vitest";
import { alvoRir, semanaDoCiclo } from "./ciclo";
import { cargaDaSessao, houveProgressao, sugerirCarga } from "./progressao";
import type { ExercicioProgressao, MetaItem, SerieRegistrada } from "./tipos";

const meta: MetaItem = { series: 3, repsMin: 8, repsMax: 12, rirMin: 1, rirMax: 2 };
const halter: ExercicioProgressao = { tipoCarga: "normal", porLado: false, incremento: 2 };
const graviton: ExercicioProgressao = { tipoCarga: "assistida", porLado: false, incremento: 5 };
const bulgaro: ExercicioProgressao = { tipoCarga: "normal", porLado: true, incremento: 2 };

const s = (carga: number, reps: number, rir: number, lado: "E" | "D" | null = null): SerieRegistrada => ({
  carga,
  reps,
  rir,
  lado,
});

const SEMANA_NORMAL = 3;

describe("semanaDoCiclo", () => {
  it("conta a semana a partir de 1", () => {
    expect(semanaDoCiclo("2026-12-14", "2026-12-14")).toBe(1);
    expect(semanaDoCiclo("2026-12-14", "2026-12-20")).toBe(1);
    expect(semanaDoCiclo("2026-12-14", "2026-12-21")).toBe(2);
    expect(semanaDoCiclo("2026-12-14", "2027-01-04")).toBe(4);
  });

  it("recusa data anterior ao início", () => {
    expect(() => semanaDoCiclo("2026-12-14", "2026-12-13")).toThrow();
  });
});

describe("alvoRir", () => {
  it("usa 2 a 3 nas semanas de adaptação", () => {
    expect(alvoRir(meta, 1)).toEqual({ min: 2, max: 3 });
    expect(alvoRir(meta, 2)).toEqual({ min: 2, max: 3 });
  });

  it("usa o RIR do plano depois da adaptação", () => {
    expect(alvoRir(meta, 3)).toEqual({ min: 1, max: 2 });
  });
});

describe("sugerirCarga", () => {
  it("sugere subir quando todas as séries chegam ao topo com a mesma carga", () => {
    const ultima = [s(22, 12, 2), s(22, 12, 1), s(22, 12, 1)];
    expect(sugerirCarga(meta, halter, ultima, SEMANA_NORMAL)).toEqual({
      cargaAtual: 22,
      novaCarga: 24,
      direcao: "subir",
    });
  });

  it("avalia pela meta do item da última sessão: 2 de 2 séries no topo sugerem subir", () => {
    // Mesa flexora feita no Inferior A (2 séries); quem chama passa a meta desse item,
    // mesmo que o treino aberto agora seja o Inferior B (3 séries).
    const metaInferiorA: MetaItem = { series: 2, repsMin: 10, repsMax: 12, rirMin: 0, rirMax: 1 };
    const metaInferiorB: MetaItem = { ...metaInferiorA, series: 3 };
    const ultima = [s(35, 12, 1), s(35, 12, 0)];
    const maquina: ExercicioProgressao = { tipoCarga: "normal", porLado: false, incremento: 5 };
    expect(sugerirCarga(metaInferiorA, maquina, ultima, SEMANA_NORMAL)).toEqual({
      cargaAtual: 35,
      novaCarga: 40,
      direcao: "subir",
    });
    expect(sugerirCarga(metaInferiorB, maquina, ultima, SEMANA_NORMAL)).toBeNull();
  });

  it("não sugere sem histórico", () => {
    expect(sugerirCarga(meta, halter, [], SEMANA_NORMAL)).toBeNull();
  });

  it("não sugere se alguma série ficou abaixo do topo", () => {
    const ultima = [s(60, 12, 2), s(60, 11, 1), s(60, 12, 1)];
    expect(sugerirCarga(meta, halter, ultima, SEMANA_NORMAL)).toBeNull();
  });

  it("não sugere se faltou série", () => {
    const ultima = [s(22, 12, 2), s(22, 12, 1)];
    expect(sugerirCarga(meta, halter, ultima, SEMANA_NORMAL)).toBeNull();
  });

  it("não sugere se as séries tiveram cargas diferentes", () => {
    const ultima = [s(24, 12, 2), s(22, 12, 1), s(22, 12, 1)];
    expect(sugerirCarga(meta, halter, ultima, SEMANA_NORMAL)).toBeNull();
  });

  it("não sugere se alguma série terminou com RIR abaixo do alvo", () => {
    const ultima = [s(22, 12, 1), s(22, 12, 1), s(22, 12, 0)];
    expect(sugerirCarga(meta, halter, ultima, SEMANA_NORMAL)).toBeNull();
  });

  it("aceita RIR acima do máximo, porque sobrou folga", () => {
    const ultima = [s(22, 12, 3), s(22, 12, 3), s(22, 12, 2)];
    expect(sugerirCarga(meta, halter, ultima, SEMANA_NORMAL)?.novaCarga).toBe(24);
  });

  it("na adaptação exige RIR de pelo menos 2", () => {
    const ultima = [s(22, 12, 2), s(22, 12, 1), s(22, 12, 1)];
    expect(sugerirCarga(meta, halter, ultima, 1)).toBeNull();
  });

  describe("na virada da semana 2 para a 3, avalia com a semana da última sessão", () => {
    const inicio = "2026-12-14";
    const semanaDaSessao = semanaDoCiclo(inicio, "2026-12-27");
    const semanaDeHoje = semanaDoCiclo(inicio, "2026-12-28");

    it("as datas caem nas semanas 2 e 3", () => {
      expect([semanaDaSessao, semanaDeHoje]).toEqual([2, 3]);
    });

    it("RIR 2 na semana 2 está dentro do alvo, mesmo que o item peça mais a partir da 3", () => {
      const metaFolgada: MetaItem = { ...meta, rirMin: 3, rirMax: 4 };
      const ultima = [s(22, 12, 2), s(22, 12, 2), s(22, 12, 2)];
      expect(sugerirCarga(metaFolgada, halter, ultima, semanaDaSessao)?.novaCarga).toBe(24);
      // Com a semana de hoje o resultado seria outro.
      expect(sugerirCarga(metaFolgada, halter, ultima, semanaDeHoje)).toBeNull();
    });

    it("RIR 1 na semana 2 está abaixo do alvo, mesmo que o item aceite 1 a partir da 3", () => {
      const ultima = [s(22, 12, 1), s(22, 12, 1), s(22, 12, 1)];
      expect(sugerirCarga(meta, halter, ultima, semanaDaSessao)).toBeNull();
      expect(sugerirCarga(meta, halter, ultima, semanaDeHoje)?.novaCarga).toBe(24);
    });
  });

  it("na carga assistida sugere diminuir a assistência", () => {
    const ultima = [s(25, 12, 2), s(25, 12, 1), s(25, 12, 1)];
    expect(sugerirCarga(meta, graviton, ultima, SEMANA_NORMAL)).toEqual({
      cargaAtual: 25,
      novaCarga: 20,
      direcao: "descer",
    });
  });

  it("no exercício por lado exige as séries dos dois lados", () => {
    const soEsquerda = [s(12, 12, 1, "E"), s(12, 12, 1, "E"), s(12, 12, 1, "E")];
    expect(sugerirCarga(meta, bulgaro, soEsquerda, SEMANA_NORMAL)).toBeNull();

    const completo = [...soEsquerda, s(12, 12, 1, "D"), s(12, 12, 1, "D"), s(12, 12, 2, "D")];
    expect(sugerirCarga(meta, bulgaro, completo, SEMANA_NORMAL)?.novaCarga).toBe(14);
  });
});

describe("cargaDaSessao e houveProgressao", () => {
  it("usa a menor carga para carga normal", () => {
    expect(cargaDaSessao([s(60, 10, 1), s(57.5, 10, 1)], "normal")).toBe(57.5);
  });

  it("usa a maior assistência para carga assistida", () => {
    expect(cargaDaSessao([s(25, 10, 1), s(30, 10, 1)], "assistida")).toBe(30);
  });

  it("detecta progressão nos dois sentidos", () => {
    expect(houveProgressao([s(24, 8, 1)], [s(22, 12, 1)], "normal")).toBe(true);
    expect(houveProgressao([s(20, 8, 1)], [s(25, 10, 1)], "assistida")).toBe(true);
    expect(houveProgressao([s(22, 8, 1)], [s(22, 12, 1)], "normal")).toBe(false);
  });
});
