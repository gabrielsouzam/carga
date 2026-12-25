import type { Lado, Musculo, PapelMusculo, TipoAtividade, TipoCarga, ValorMedida } from "@carga/domain";

/*
 * Linhas já buscadas no banco, no formato que as funções puras de montagem recebem.
 * Não dependem do D1 nem do Drizzle, para os testes montarem à mão.
 */

export interface LinhaCiclo {
  id: number;
  dataInicio: string;
}

export interface LinhaTreino {
  id: number;
  nome: string;
  diaSemana: number;
  /** Número de itens do treino. */
  exercicios: number;
  /** Data local (sessao.data) da última sessão finalizada deste treino. */
  ultimaData: string | null;
}

export interface LinhaSessaoAberta {
  id: number;
  treinoId: number;
  treinoNome: string;
  /** Data local em que a sessão foi aberta. */
  data: string;
  /** Séries já registradas. */
  series: number;
  observacao: string | null;
}

export interface LinhaSessao {
  id: number;
  treinoId: number;
  data: string;
  finalizadaEm: string | null;
}

export interface LinhaItem {
  id: number;
  treinoId: number;
  ordem: number;
  series: number;
  repsMin: number;
  repsMax: number;
  rirMin: number;
  rirMax: number;
  descansoMinSeg: number;
  descansoMaxSeg: number;
  observacao: string | null;
  /** Nula nos itens do plano; num exercício extra, a sessão em que ele existe. */
  sessaoId: number | null;
}

/** Um item do plano com os exercícios que ele aceita, para a meta de um extra. */
export interface LinhaItemComOpcoes extends LinhaItem {
  exercicioIds: number[];
}

export interface LinhaOpcao {
  itemId: number;
  exercicioId: number;
  nome: string;
  nomeCurto: string | null;
  padrao: boolean;
  tipoCarga: TipoCarga;
  porLado: boolean;
  incremento: number;
}

/** Um exercício do catálogo (tabela exercicio), com os músculos diretos. */
export interface LinhaExercicioCatalogo {
  exercicioId: number;
  nome: string;
  nomeCurto: string | null;
  tipoCarga: TipoCarga;
  porLado: boolean;
  incremento: number;
  direto: Musculo[];
}

/** Uma sessão em que o exercício aparece, candidata a "última sessão". */
export interface LinhaCandidata {
  exercicioId: number;
  sessaoId: number;
  data: string;
  criadoEm: string;
  finalizadaEm: string | null;
  /** data_inicio do ciclo a que a sessão pertence (pode ser um ciclo anterior). */
  cicloDataInicio: string;
}

export interface LinhaSerie {
  id: number;
  sessaoId: number;
  itemId: number;
  exercicioId: number;
  numero: number;
  lado: Lado | null;
  carga: number;
  reps: number;
  rir: number;
}

/** Uma série do histórico, com a sessão, o treino e o exercício dela. */
export interface LinhaHistorico extends LinhaSerie {
  data: string;
  criadoEm: string;
  finalizadaEm: string | null;
  observacao: string | null;
  treinoNome: string;
  nome: string;
  nomeCurto: string | null;
  tipoCarga: TipoCarga;
}

export interface LinhaAtividade {
  id: number;
  tipo: TipoAtividade;
  data: string;
  duracaoMin: number;
  distanciaKm: number | null;
  esforco: number | null;
  observacao: string | null;
  criadoEm: string;
}

/** Uma série para o volume: a vaga e o exercício feito de verdade. */
export interface LinhaSerieVolume {
  sessaoId: number;
  /** Data local da sessão: agrupa as séries por semana no histórico de volume. */
  data: string;
  itemId: number;
  exercicioId: number;
  numero: number;
  lado: Lado | null;
}

/** Um item do ciclo com a opção padrão, para o volume planejado. */
export interface LinhaItemPlanejado {
  itemId: number;
  series: number;
  exercicioId: number;
}

export interface LinhaExercicioMusculo {
  exercicioId: number;
  musculo: Musculo;
  papel: PapelMusculo;
}

/** Uma avaliação de dobras e circunferências com as medidas dela. */
export interface LinhaAvaliacao {
  id: number;
  data: string;
  pesoKg: number | null;
  observacao: string | null;
  criadoEm: string;
  medidas: ValorMedida[];
}
