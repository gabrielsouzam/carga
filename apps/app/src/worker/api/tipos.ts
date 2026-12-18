import type { FaixaRir, Lado, SugestaoCarga, TipoCarga } from "@carga/domain";

/*
 * Formato das respostas da API. O React importa os tipos daqui: este arquivo não pode
 * depender de Env, D1 nem de nada do runtime do Worker.
 */

export interface Erro {
  erro: string;
}

export interface SerieFeita {
  numero: number;
  lado: Lado | null;
  carga: number;
  reps: number;
  rir: number;
}

export interface SerieGravada extends SerieFeita {
  id: number;
  itemId: number;
  exercicioId: number;
}

export interface TreinoResumo {
  id: number;
  nome: string;
  diaSemana: number;
  exercicios: number;
  /** Data local da última sessão finalizada deste treino. */
  ultimaData: string | null;
}

export interface SessaoAbertaResumo {
  id: number;
  treinoId: number;
  treinoNome: string;
  /** Data local em que a sessão foi aberta. */
  data: string;
  series: number;
}

export interface RespostaHoje {
  data: string;
  semana: number;
  adaptacao: boolean;
  /** null na quarta, quinta e domingo. */
  treinoDoDia: number | null;
  /** Em ordem de segunda a domingo. */
  treinos: TreinoResumo[];
  sessaoAberta: SessaoAbertaResumo | null;
  /** Treinos com sessão finalizada com data de hoje. */
  finalizadasHoje: number[];
  /** Datas, de segunda a domingo desta semana, com sessão finalizada. */
  diasFeitos: string[];
}

export interface UltimaSessao {
  data: string;
  series: SerieFeita[];
  /** cargaDaSessao. */
  carga: number | null;
}

export interface OpcaoDoItem {
  exercicioId: number;
  nome: string;
  /** Para os chips de variação; o nome inteiro quando o exercício não tem nome curto. */
  nomeCurto: string;
  padrao: boolean;
  tipoCarga: TipoCarga;
  porLado: boolean;
  incremento: number;
  ultima: UltimaSessao | null;
  /** Avaliada com a meta do item em que a última sessão foi feita, não a do item atual. */
  sugestao: SugestaoCarga | null;
}

export interface ItemDoTreino {
  id: number;
  ordem: number;
  meta: {
    series: number;
    repsMin: number;
    repsMax: number;
    /** RIR alvo na semana de hoje. */
    rir: FaixaRir;
    descanso: { minSeg: number; maxSeg: number };
    observacao: string | null;
  };
  opcoes: OpcaoDoItem[];
}

export interface RespostaTreino {
  id: number;
  nome: string;
  diaSemana: number;
  semana: number;
  itens: ItemDoTreino[];
  /** A sessão aberta, se for deste treino. */
  sessaoAberta: { id: number; data: string; faltam: number; series: SerieGravada[] } | null;
}

export interface RespostaSessao {
  id: number;
  treinoId: number;
  data: string;
}

export interface ConflitoSessao extends Erro {
  sessaoAberta: { id: number; treinoId: number; treinoNome: string; data: string };
}

export interface RespostaFinalizar {
  id: number;
  finalizadaEm: string;
  faltam: number;
}
