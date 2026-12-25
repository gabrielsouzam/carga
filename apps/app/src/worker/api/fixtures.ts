import type { LinhaCandidata, LinhaItem, LinhaOpcao, LinhaSerie, LinhaSessao } from "./linhas";

/* Construtores de linhas para os testes. */

export const item = (p: Partial<LinhaItem> = {}): LinhaItem => ({
  id: 1,
  treinoId: 1,
  ordem: 1,
  series: 3,
  repsMin: 8,
  repsMax: 12,
  rirMin: 1,
  rirMax: 2,
  descansoMinSeg: 90,
  descansoMaxSeg: 120,
  observacao: null,
  sessaoId: null,
  ...p,
});

export const opcao = (p: Partial<LinhaOpcao> = {}): LinhaOpcao => ({
  itemId: 1,
  exercicioId: 10,
  nome: "Agachamento livre",
  nomeCurto: null,
  padrao: true,
  tipoCarga: "normal",
  porLado: false,
  incremento: 2.5,
  ...p,
});

export const candidata = (p: Partial<LinhaCandidata> = {}): LinhaCandidata => ({
  exercicioId: 10,
  sessaoId: 1,
  data: "2026-12-14",
  criadoEm: "2026-12-14 21:00:00",
  finalizadaEm: "2026-12-14 22:00:00",
  cicloDataInicio: "2026-12-14",
  ...p,
});

let proximoId = 1000;
export const serie = (p: Partial<LinhaSerie> = {}): LinhaSerie => ({
  id: proximoId++,
  sessaoId: 1,
  itemId: 1,
  exercicioId: 10,
  numero: 1,
  lado: null,
  carga: 60,
  reps: 10,
  rir: 2,
  ...p,
});

export const sessao = (p: Partial<LinhaSessao> = {}): LinhaSessao => ({
  id: 1,
  treinoId: 1,
  data: "2026-12-14",
  finalizadaEm: null,
  ...p,
});
