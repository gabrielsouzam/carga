import type {
  FaixaRir,
  Lado,
  Musculo,
  Ponto,
  SugestaoCarga,
  TipoAtividade,
  TipoAvisoDeload,
  TipoCarga,
  TipoPonto,
  UnidadePonto,
} from "@carga/domain";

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
  /**
   * Treinos finalizados de segunda a domingo desta semana, um por data e treino, em ordem de
   * data. Só musculação. A faixa usa para a marca de feito (o treino planejado do dia).
   */
  feitosNaSemana: TreinoFeito[];
  /** Corridas e futebóis de segunda a domingo desta semana, da mais recente para a mais antiga. */
  atividadesDaSemana: AtividadeResposta[];
  deload: DeloadHoje;
  /** "Hora de refazer as medidas" a partir de 6 semanas desde a última avaliação; null sem nenhuma. */
  lembreteMedidas: string | null;
}

export interface TreinoFeito {
  /** Data local da sessão. */
  data: string;
  treinoId: number;
}

export interface AvisoDeloadResposta {
  tipo: TipoAvisoDeload;
  texto: string;
}

export interface DeloadHoje {
  /** A semana atual está marcada como deload. */
  semanaAtual: boolean;
  /** A próxima semana está marcada como deload. */
  proximaSemana: boolean;
  /** A semana atual já tem séries registradas (sessões abertas ou finalizadas). */
  seriesNaSemana: boolean;
  /** null na semana de deload e com a próxima marcada. */
  aviso: AvisoDeloadResposta | null;
}

export interface RespostaDeload {
  /** Segunda-feira da semana marcada. */
  semanaInicio: string;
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
  /** Exercício extra: só existe nesta sessão, depois dos itens do plano, e sem alternativas. */
  extra: boolean;
  meta: {
    /** Na semana de deload, já reduzida (metade, arredondando para cima). */
    series: number;
    repsMin: number;
    repsMax: number;
    /** RIR alvo na semana de hoje. */
    rir: FaixaRir;
    descanso: { minSeg: number; maxSeg: number };
    observacao: string | null;
  };
  opcoes: OpcaoDoItem[];
  /**
   * Exercícios do catálogo com músculo direto em comum com as opções, para a troca no
   * Registro (padrao false). Cada um com a última sessão e a sugestão dele.
   */
  alternativas: OpcaoDoItem[];
}

/** Um exercício que pode entrar na sessão como extra. */
export interface ExtraDisponivel {
  exercicioId: number;
  nome: string;
  /** O primeiro músculo direto, para agrupar a lista. */
  musculo: Musculo | null;
}

export interface RespostaExtra {
  itemId: number;
}

export interface RespostaTreino {
  id: number;
  nome: string;
  diaSemana: number;
  semana: number;
  /** A semana de hoje é de deload: meta reduzida e sem sugestão de carga. */
  deload: boolean;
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
  /** O catálogo sem o que já está em uso na sessão; vazio sem sessão aberta. */
  extrasDisponiveis: ExtraDisponivel[];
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
  /** Sessão de semana de deload: nunca serve de anterior e não tem `subiu`. */
  deload: boolean;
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

export interface MedidaResposta {
  ponto: Ponto;
  nome: string;
  tipo: TipoPonto;
  unidade: UnidadePonto;
  valor: number;
}

/** Comparação com a avaliação anterior por data. */
export interface ComparacaoResposta {
  /** Só as dobras medidas nas duas; null sem anterior ou sem dobra em comum. */
  somaDobras: { atual: number; anterior: number; pontos: number } | null;
  /** Atual menos anterior, por ponto medido nas duas, na ordem do catálogo. */
  diferencas: MedidaResposta[];
  diferencaPeso: number | null;
}

export interface AvaliacaoResposta {
  id: number;
  /** Data local. */
  data: string;
  pesoKg: number | null;
  observacao: string | null;
  /** Na ordem do catálogo. */
  medidas: MedidaResposta[];
  /** Soma de todas as dobras desta avaliação, sem comparar. */
  somaDobras: { soma: number; pontos: number };
  /** null quando não há avaliação anterior. */
  comparacao: ComparacaoResposta | null;
}

export interface RespostaAvaliacoes {
  /** Da mais recente para a mais antiga, por data. */
  avaliacoes: AvaliacaoResposta[];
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
  /** Do ciclo atual, com a opção padrão de cada item (reduzido na semana de deload). */
  planejado: VolumeResposta;
}

export interface RespostaVolume {
  /** Segunda-feira da semana. */
  inicio: string;
  /** Domingo da semana. */
  fim: string;
  /** Segunda-feira da semana de hoje: a tela não avança além dela. */
  inicioSemanaAtual: string;
  /** Semana de deload: o planejado já vem reduzido. */
  deload: boolean;
  /** Na ordem de MUSCULOS. */
  musculos: VolumeMusculoResposta[];
}

export interface VolumeSemanaMusculo {
  musculo: Musculo;
  nome: string;
  feito: VolumeResposta;
  /** Do ciclo atual (reduzido na semana de deload); null nas semanas anteriores ao início do ciclo. */
  planejado: VolumeResposta | null;
}

export interface VolumeSemana {
  /** Segunda-feira. */
  inicio: string;
  /** Domingo. */
  fim: string;
  deload: boolean;
  /** É a semana de hoje. */
  emAndamento: boolean;
  /** Na ordem de MUSCULOS. */
  musculos: VolumeSemanaMusculo[];
}

export interface RespostaHistoricoVolume {
  /** Da mais antiga para a semana atual. */
  semanas: VolumeSemana[];
}
