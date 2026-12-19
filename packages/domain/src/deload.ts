import { dataValida } from "./atividades";
import { segundaDaSemana, somarDias } from "./datas";
import type { Lado, TipoCarga } from "./tipos";

/*
 * Deload: "a cada 6 a 8 semanas, ou se as cargas caírem por 2 semanas seguidas, faça uma
 * semana com metade das séries". A semana de deload é marcada pelo usuário (tabela deload,
 * pela segunda-feira). Uma sessão está em deload quando a segunda-feira da data dela está
 * marcada: isso não fica gravado na sessão.
 */

export type TipoAvisoDeload = "considere" | "hora" | "queda";

export const TEXTO_AVISO_DELOAD: Record<TipoAvisoDeload, string> = {
  considere: "Considere uma semana de deload",
  hora: "Hora do deload",
  queda: "As cargas caíram por 2 semanas. Considere uma semana de deload.",
};

/** A partir de quantas semanas completas com treino aparece cada aviso por tempo. */
export const SEMANAS_CONSIDERE = 6;
export const SEMANAS_HORA = 8;
/** Mínimo de exercícios comparáveis para uma semana contar como queda. */
export const MIN_COMPARAVEIS_QUEDA = 3;

/** Séries no deload: metade, arredondando para cima (3 → 2, 2 → 1, 1 → 1). */
export function seriesNoDeload(series: number): number {
  return Math.ceil(series / 2);
}

/** Meta da semana: no deload só as séries mudam; reps e RIR ficam iguais. */
export function metaDaSemana<T extends { series: number }>(meta: T, deload: boolean): T {
  return deload ? { ...meta, series: seriesNoDeload(meta.series) } : meta;
}

/** true quando a semana da data (pela segunda-feira) está marcada como deload. */
export function emSemanaDeload(data: string, deloads: ReadonlySet<string>): boolean {
  return deloads.has(segundaDaSemana(data));
}

/**
 * Só a semana atual ou a próxima podem ser marcadas ou desmarcadas, pela segunda-feira.
 * Devolve a mensagem de erro em português, ou null.
 */
export function semanaDeloadPermitida(semana: string, hoje: string): string | null {
  if (!dataValida(semana)) return "A semana deve ser uma data AAAA-MM-DD.";
  if (segundaDaSemana(semana) !== semana) return "A semana deve começar numa segunda-feira.";
  const atual = segundaDaSemana(hoje);
  if (semana < atual) return "Essa semana já passou.";
  if (semana > somarDias(atual, 7)) return "Só dá para marcar a semana atual ou a próxima.";
  return null;
}

/** O último deload com semana até `ate` (uma segunda-feira), ou null. */
function ultimoDeload(deloads: ReadonlySet<string>, ate: string): string | null {
  let ultimo: string | null = null;
  for (const d of deloads) if (d <= ate && (ultimo === null || d > ultimo)) ultimo = d;
  return ultimo;
}

/** Semana de deload agora ou já marcada para a próxima: não há aviso. */
function deloadAgoraOuProxima(hoje: string, deloads: ReadonlySet<string>): boolean {
  const atual = segundaDaSemana(hoje);
  return deloads.has(atual) || deloads.has(somarDias(atual, 7));
}

/**
 * Segunda-feira a partir da qual as semanas contam para o aviso por tempo: a mais recente
 * entre a semana do início do ciclo atual e a semana seguinte ao último deload.
 */
export function inicioContagem(cicloInicio: string, deloads: ReadonlySet<string>, hoje: string): string {
  const doCiclo = segundaDaSemana(cicloInicio);
  const ultimo = ultimoDeload(deloads, segundaDaSemana(hoje));
  const depoisDoDeload = ultimo === null ? null : somarDias(ultimo, 7);
  return depoisDoDeload !== null && depoisDoDeload > doCiclo ? depoisDoDeload : doCiclo;
}

/**
 * Aviso por tempo. Conta as semanas completas (antes da semana atual), desde o início da
 * contagem, com pelo menos uma sessão finalizada. A partir de 6, "considere"; de 8, "hora".
 * @param datasFinalizadas Datas locais das sessões finalizadas (repetidas não importam).
 */
export function avisoPorTempo(p: {
  hoje: string;
  cicloInicio: string;
  deloads: ReadonlySet<string>;
  datasFinalizadas: string[];
}): "considere" | "hora" | null {
  if (deloadAgoraOuProxima(p.hoje, p.deloads)) return null;
  const inicio = inicioContagem(p.cicloInicio, p.deloads, p.hoje);
  const atual = segundaDaSemana(p.hoje);
  const semanas = new Set(
    p.datasFinalizadas
      .map(segundaDaSemana)
      .filter((s) => s >= inicio && s < atual && !p.deloads.has(s)),
  );
  if (semanas.size >= SEMANAS_HORA) return "hora";
  if (semanas.size >= SEMANAS_CONSIDERE) return "considere";
  return null;
}

/** Uma série de sessão finalizada, para o aviso por queda. */
export interface SerieParaQueda {
  sessaoId: number;
  data: string;
  criadoEm: string;
  exercicioId: number;
  tipoCarga: TipoCarga;
  carga: number;
  lado: Lado | null;
}

export interface CargaDaSemana {
  carga: number;
  tipoCarga: TipoCarga;
}

/** As duas semanas avaliadas no aviso por queda, cada uma com a semana com que é comparada. */
export interface SemanaAvaliada {
  semana: string;
  anterior: string;
}

/**
 * Semanas do aviso por queda: a passada (W1) e a retrasada (W2). A anterior de cada uma é a
 * semana de calendário anterior que não é deload. null quando W1 ou W2 é deload ou vem antes
 * do último deload: as quedas de antes de um deload não contam depois dele.
 */
export function semanasDaQueda(hoje: string, deloads: ReadonlySet<string>): SemanaAvaliada[] | null {
  const atual = segundaDaSemana(hoje);
  const w1 = somarDias(atual, -7);
  const w2 = somarDias(atual, -14);
  const ultimo = ultimoDeload(deloads, atual);
  if (ultimo !== null && ultimo >= w2) return null;
  let anteriorW2 = somarDias(w2, -7);
  while (deloads.has(anteriorW2)) anteriorW2 = somarDias(anteriorW2, -7);
  return [
    { semana: w1, anterior: w2 },
    { semana: w2, anterior: anteriorW2 },
  ];
}

const maisRecente = (a: SerieParaQueda, b: SerieParaQueda) =>
  a.data !== b.data ? a.data > b.data : a.criadoEm !== b.criadoEm ? a.criadoEm > b.criadoEm : a.sessaoId > b.sessaoId;

/**
 * Carga de cada exercício (por variação) numa semana: a cargaDaSessao da última sessão
 * finalizada da semana em que ele aparece. Recebe só as séries da semana.
 */
export function cargasDaSemana(series: SerieParaQueda[]): Map<number, CargaDaSemana> {
  const ultima = new Map<number, SerieParaQueda>();
  for (const s of series) {
    const atual = ultima.get(s.exercicioId);
    if (!atual || maisRecente(s, atual)) ultima.set(s.exercicioId, s);
  }
  const cargas = new Map<number, CargaDaSemana>();
  for (const [exercicioId, ref] of ultima) {
    const daSessao = series.filter((s) => s.exercicioId === exercicioId && s.sessaoId === ref.sessaoId);
    const valores = daSessao.map((s) => s.carga);
    // Mesmo critério de cargaDaSessao: a menor carga, ou a maior assistência.
    const carga = ref.tipoCarga === "assistida" ? Math.max(...valores) : Math.min(...valores);
    cargas.set(exercicioId, { carga, tipoCarga: ref.tipoCarga });
  }
  return cargas;
}

/**
 * A semana teve queda quando há pelo menos 3 exercícios feitos nas duas semanas e pelo menos
 * metade deles caiu. Cair é a carga descer; na assistida, a assistência subir.
 */
export function semanaComQueda(atual: Map<number, CargaDaSemana>, anterior: Map<number, CargaDaSemana>): boolean {
  let comparaveis = 0;
  let cairam = 0;
  for (const [exercicioId, a] of atual) {
    const b = anterior.get(exercicioId);
    if (!b) continue;
    comparaveis++;
    if (a.tipoCarga === "assistida" ? a.carga > b.carga : a.carga < b.carga) cairam++;
  }
  return comparaveis >= MIN_COMPARAVEIS_QUEDA && cairam * 2 >= comparaveis;
}

/** Séries das semanas que o aviso por queda precisa: de `desde` até o domingo passado. */
export function inicioJanelaQueda(hoje: string, deloads: ReadonlySet<string>): string | null {
  const semanas = semanasDaQueda(hoje, deloads);
  return semanas ? semanas[1]!.anterior : null;
}

/** true quando a semana passada e a retrasada tiveram queda (ver semanasDaQueda). */
export function avisoPorQueda(hoje: string, deloads: ReadonlySet<string>, series: SerieParaQueda[]): boolean {
  if (deloadAgoraOuProxima(hoje, deloads)) return false;
  const semanas = semanasDaQueda(hoje, deloads);
  if (!semanas) return false;
  const porSemana = new Map<string, SerieParaQueda[]>();
  for (const s of series) {
    const seg = segundaDaSemana(s.data);
    porSemana.set(seg, [...(porSemana.get(seg) ?? []), s]);
  }
  const cargas = (semana: string) => cargasDaSemana(porSemana.get(semana) ?? []);
  return semanas.every(({ semana, anterior }) => semanaComQueda(cargas(semana), cargas(anterior)));
}

export interface AvisoDeload {
  tipo: TipoAvisoDeload;
  texto: string;
}

/**
 * O aviso de deload da semana, ou null. Prioridade: "hora", depois "queda", depois
 * "considere". Nada na semana de deload nem com a próxima já marcada.
 */
export function avisoDeload(p: {
  hoje: string;
  cicloInicio: string;
  deloads: ReadonlySet<string>;
  datasFinalizadas: string[];
  seriesFinalizadas: SerieParaQueda[];
}): AvisoDeload | null {
  const tempo = avisoPorTempo(p);
  const tipo: TipoAvisoDeload | null =
    tempo === "hora" ? "hora" : avisoPorQueda(p.hoje, p.deloads, p.seriesFinalizadas) ? "queda" : tempo;
  return tipo ? { tipo, texto: TEXTO_AVISO_DELOAD[tipo] } : null;
}
