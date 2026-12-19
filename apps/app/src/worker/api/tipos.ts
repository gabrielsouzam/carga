import type { FaixaRir, Lado, Musculo, SugestaoCarga, TipoAtividade, TipoCarga } from "@carga/domain";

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
  /** Datas, de segunda a domingo desta semana, com sessão finalizada. Só musculação. */
  diasFeitos: string[];
  /** Corridas e futebóis de segunda a domingo desta semana, da mais recente para a mais antiga. */
  atividadesDaSemana: AtividadeResposta[];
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
  sessaoAberta: {
    id: number;
    data: string;
    faltam: number;
    series: SerieGravada[];
    observacao: string | null;
  } | null;
  /** A última sessão finalizada deste treino com a data de hoje (modo só leitura). */
  finalizadaHoje: { id: number; observacao: string | null } | null;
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

/** Uma sessão no histórico de um exercício (uma entrada por sessão e exercício). */
export interface EntradaHistorico {
  sessaoId: number;
  /** Data local da sessão. */
  data: string;
  treinoNome: string;
  exercicioId: number;
  nome: string;
  /** O nome inteiro quando o exercício não tem nome curto. */
  nomeCurto: string;
  tipoCarga: TipoCarga;
  observacao: string | null;
  /** Por número e lado (E antes de D). */
  series: SerieFeita[];
  /** cargaDaSessao. */
  carga: number | null;
  /** houveProgressao contra a sessão finalizada anterior do mesmo exercício. */
  subiu: boolean;
  /** cargaDaSessao da sessão finalizada anterior do mesmo exercício. */
  cargaAnterior: number | null;
  /** A sessão aberta: vem no topo e nunca serve de anterior. */
  emAndamento: boolean;
}

export interface RespostaHistorico {
  entradas: EntradaHistorico[];
}

export interface RespostaObservacao {
  id: number;
  observacao: string | null;
}

/** Uma corrida ou um futebol. */
export interface AtividadeResposta {
  id: number;
  tipo: TipoAtividade;
  /** Data local. */
  data: string;
  duracaoMin: number;
  distanciaKm: number | null;
  esforco: number | null;
  observacao: string | null;
  /** ritmoSegPorKm: só na corrida com distância. */
  ritmoSegKm: number | null;
}

export interface RespostaAtividades {
  /** Da mais recente para a mais antiga. */
  atividades: AtividadeResposta[];
}

export interface VolumeResposta {
  diretas: number;
  indiretas: number;
  /** Diretas mais metade das indiretas. */
  total: number;
}

export interface VolumeMusculoResposta {
  musculo: Musculo;
  nome: string;
  /** Séries registradas na semana, abertas ou finalizadas, pela variação feita. */
  feito: VolumeResposta;
  /** Do ciclo atual, com a opção padrão de cada item. */
  planejado: VolumeResposta;
}

export interface RespostaVolume {
  /** Segunda-feira da semana. */
  inicio: string;
  /** Domingo da semana. */
  fim: string;
  /** Segunda-feira da semana de hoje: a tela não avança além dela. */
  inicioSemanaAtual: string;
  /** Na ordem de MUSCULOS. */
  musculos: VolumeMusculoResposta[];
}
