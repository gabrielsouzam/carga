import type { EntradaHistorico, ItemDoTreino, OpcaoDoItem, RespostaTreino, SerieFeita, SerieGravada } from "../worker/api/tipos";

/* Construtores de respostas da API para os testes das telas. */

export const opcaoTela = (p: Partial<OpcaoDoItem> = {}): OpcaoDoItem => ({
  exercicioId: 10,
  nome: "Supino reto com barra",
  nomeCurto: "Supino",
  padrao: true,
  tipoCarga: "normal",
  porLado: false,
  incremento: 2.5,
  ultima: null,
  sugestao: null,
  ...p,
});

export const itemTela = (p: Partial<ItemDoTreino> = {}): ItemDoTreino => ({
  id: 1,
  ordem: 1,
  extra: false,
  meta: {
    series: 3,
    repsMin: 6,
    repsMax: 10,
    rir: { min: 1, max: 2 },
    descanso: { minSeg: 180, maxSeg: 180 },
    observacao: null,
  },
  opcoes: [opcaoTela()],
  alternativas: [],
  ...p,
});

export const feita = (numero: number, carga: number, reps: number, rir: number, lado: "E" | "D" | null = null): SerieFeita => ({
  numero,
  lado,
  carga,
  reps,
  rir,
});

let proximoId = 500;
export const gravada = (p: Partial<SerieGravada> = {}): SerieGravada => ({
  id: proximoId++,
  itemId: 1,
  exercicioId: 10,
  numero: 1,
  lado: null,
  carga: 60,
  reps: 10,
  rir: 2,
  ...p,
});

export const treinoTela = (p: Partial<RespostaTreino> = {}): RespostaTreino => ({
  id: 2,
  nome: "Superior A",
  diaSemana: 2,
  semana: 3,
  deload: false,
  itens: [itemTela()],
  sessaoAberta: { id: 9, data: "2026-12-29", faltam: 3, series: [], observacao: null },
  finalizadaHoje: null,
  extrasDisponiveis: [],
  ...p,
});

export const entradaTela = (p: Partial<EntradaHistorico> = {}): EntradaHistorico => ({
  sessaoId: 1,
  data: "2026-12-14",
  treinoNome: "Inferior A",
  exercicioId: 10,
  nome: "Agachamento livre",
  nomeCurto: "Livre",
  tipoCarga: "normal",
  observacao: null,
  series: [feita(1, 60, 10, 2)],
  carga: 60,
  subiu: false,
  cargaAnterior: null,
  emAndamento: false,
  deload: false,
  ...p,
});
