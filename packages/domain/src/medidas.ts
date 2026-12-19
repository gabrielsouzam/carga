/*
 * Dobras cutâneas e circunferências, medidas por um avaliador e lançadas depois. Aqui só se
 * guarda e compara: não há cálculo de percentual de gordura, e nada disso entra em
 * progressão, sugestão, volume ou deload.
 */

import { dataValida } from "./atividades";
import { somarDias } from "./datas";

/** Pontos de medida, na ordem da tela: 9 dobras e depois 10 circunferências. */
export const PONTOS = [
  "peitoral",
  "axilar_media",
  "triceps",
  "subescapular",
  "abdominal",
  "suprailiaca",
  "coxa",
  "biceps",
  "panturrilha",
  "torax",
  "cintura",
  "abdomen",
  "quadril",
  "braco_d",
  "braco_e",
  "coxa_d",
  "coxa_e",
  "panturrilha_d",
  "panturrilha_e",
] as const;
export type Ponto = (typeof PONTOS)[number];

export type TipoPonto = "dobra" | "circunferencia";
export type UnidadePonto = "mm" | "cm";

export interface InfoPonto {
  codigo: Ponto;
  nome: string;
  tipo: TipoPonto;
  unidade: UnidadePonto;
}

const NOMES: Record<Ponto, string> = {
  peitoral: "Peitoral",
  axilar_media: "Axilar média",
  triceps: "Tríceps",
  subescapular: "Subescapular",
  abdominal: "Abdominal",
  suprailiaca: "Suprailíaca",
  coxa: "Coxa",
  biceps: "Bíceps",
  panturrilha: "Panturrilha",
  torax: "Tórax",
  cintura: "Cintura",
  abdomen: "Abdômen",
  quadril: "Quadril",
  braco_d: "Braço direito",
  braco_e: "Braço esquerdo",
  coxa_d: "Coxa direita",
  coxa_e: "Coxa esquerda",
  panturrilha_d: "Panturrilha direita",
  panturrilha_e: "Panturrilha esquerda",
};

const DOBRAS = 9;

export const CATALOGO_PONTOS = Object.fromEntries(
  PONTOS.map((codigo, i): [Ponto, InfoPonto] => {
    const tipo: TipoPonto = i < DOBRAS ? "dobra" : "circunferencia";
    return [codigo, { codigo, nome: NOMES[codigo], tipo, unidade: tipo === "dobra" ? "mm" : "cm" }];
  }),
) as Record<Ponto, InfoPonto>;

export const FAIXA_POR_TIPO: Record<TipoPonto, { min: number; max: number }> = {
  dobra: { min: 1, max: 80 },
  circunferencia: { min: 10, max: 200 },
};
export const FAIXA_PESO = { min: 30, max: 250 };

/** Semanas desde a última avaliação a partir das quais aparece o lembrete. */
export const SEMANAS_LEMBRETE = 6;
export const TEXTO_LEMBRETE_MEDIDAS = "Hora de refazer as medidas";

export interface ValorMedida {
  ponto: Ponto;
  valor: number;
}

export interface Avaliacao {
  /** YYYY-MM-DD no fuso do usuário. */
  data: string;
  pesoKg: number | null;
  medidas: ValorMedida[];
}

/** O que chega para validar: o ponto ainda pode não ser do catálogo. */
export interface DadosAvaliacao {
  data: string;
  pesoKg: number | null;
  medidas: { ponto: string; valor: number }[];
}

const ehPonto = (p: string): p is Ponto => (PONTOS as readonly string[]).includes(p);
/** Até uma casa decimal, tolerando o resíduo do ponto flutuante (80,1 + 0,2). */
const umaCasa = (v: number) => Math.abs(v * 10 - Math.round(v * 10)) < 1e-6;
const umaCasaArred = (v: number) => Math.round(v * 10) / 10;
const NOME_TIPO: Record<TipoPonto, string> = { dobra: "dobra", circunferencia: "circunferência" };

/**
 * Valida a avaliação completa. `hoje` é a data local do usuário (dataLocal). Devolve a
 * primeira mensagem de erro, em português, ou null se a avaliação pode ser gravada.
 */
export function validarAvaliacao(a: DadosAvaliacao, hoje: string): string | null {
  if (typeof a.data !== "string" || !dataValida(a.data)) return "Data inválida. Use AAAA-MM-DD.";
  if (a.data > hoje) return "A data não pode ser no futuro.";
  if (a.pesoKg !== null) {
    if (!Number.isFinite(a.pesoKg) || a.pesoKg < FAIXA_PESO.min || a.pesoKg > FAIXA_PESO.max) {
      return `O peso deve ficar entre ${FAIXA_PESO.min} e ${FAIXA_PESO.max} kg.`;
    }
    if (!umaCasa(a.pesoKg)) return "Use no máximo uma casa decimal no peso.";
  }
  const vistos = new Set<Ponto>();
  for (const m of a.medidas) {
    if (!ehPonto(m.ponto)) return `Ponto de medida desconhecido: ${m.ponto}.`;
    const info = CATALOGO_PONTOS[m.ponto];
    if (vistos.has(m.ponto)) return `${info.nome} aparece mais de uma vez.`;
    vistos.add(m.ponto);
    const { min, max } = FAIXA_POR_TIPO[info.tipo];
    if (!Number.isFinite(m.valor) || m.valor < min || m.valor > max) {
      return `A ${NOME_TIPO[info.tipo]} ${info.nome} deve ficar entre ${min} e ${max} ${info.unidade}.`;
    }
    if (!umaCasa(m.valor)) return `Use no máximo uma casa decimal em ${info.nome}.`;
  }
  if (a.pesoKg === null && a.medidas.length === 0) return "Informe o peso ou pelo menos uma medida.";
  return null;
}

export function ordenarMedidas<M extends { ponto: Ponto }>(medidas: M[]): M[] {
  return [...medidas].sort((x, y) => PONTOS.indexOf(x.ponto) - PONTOS.indexOf(y.ponto));
}

const ehDobra = (p: Ponto) => CATALOGO_PONTOS[p].tipo === "dobra";

/** Soma das dobras de uma avaliação só, sem comparar. */
export function somaDobras(medidas: ValorMedida[]): { soma: number; pontos: number } {
  const dobras = medidas.filter((m) => ehDobra(m.ponto));
  return { soma: umaCasaArred(dobras.reduce((s, m) => s + m.valor, 0)), pontos: dobras.length };
}

/** A avaliação com a maior data antes da data da atual, ou null. A ordem de criação não importa. */
export function anteriorPorData<A extends Avaliacao>(avaliacoes: A[], atual: Avaliacao): A | null {
  let melhor: A | null = null;
  for (const a of avaliacoes) {
    if (a.data < atual.data && (melhor === null || a.data > melhor.data)) melhor = a;
  }
  return melhor;
}

export interface ComparacaoAvaliacao {
  /** Só com as dobras medidas nas duas; null sem anterior ou sem dobra em comum. */
  somaDobras: { atual: number; anterior: number; pontos: number } | null;
  /** Atual menos anterior, por ponto medido nas duas, na ordem do catálogo. */
  diferencas: ValorMedida[];
  diferencaPeso: number | null;
}

/**
 * Compara com a anterior. A soma das dobras usa só os pontos medidos nas duas: o avaliador pode
 * medir 3 pontos numa vez e 7 na outra, e somar tudo daria uma queda ou subida falsa.
 */
export function compararAvaliacoes(atual: Avaliacao, anterior: Avaliacao | null): ComparacaoAvaliacao {
  if (!anterior) return { somaDobras: null, diferencas: [], diferencaPeso: null };
  const antes = new Map(anterior.medidas.map((m) => [m.ponto, m.valor]));
  const comuns = ordenarMedidas(atual.medidas.filter((m) => antes.has(m.ponto)));
  const diferencas = comuns.map((m) => ({ ponto: m.ponto, valor: umaCasaArred(m.valor - antes.get(m.ponto)!) }));
  const dobras = comuns.filter((m) => ehDobra(m.ponto));
  const somaDobrasComuns =
    dobras.length === 0
      ? null
      : {
          atual: umaCasaArred(dobras.reduce((s, m) => s + m.valor, 0)),
          anterior: umaCasaArred(dobras.reduce((s, m) => s + antes.get(m.ponto)!, 0)),
          pontos: dobras.length,
        };
  const diferencaPeso =
    atual.pesoKg !== null && anterior.pesoKg !== null ? umaCasaArred(atual.pesoKg - anterior.pesoKg) : null;
  return { somaDobras: somaDobrasComuns, diferencas, diferencaPeso };
}

/**
 * Soma das dobras para o gráfico: usa só as dobras medidas em todas as avaliações, pelo mesmo
 * motivo da comparação (somar conjuntos diferentes dá subida ou queda falsa). A série vem em
 * ordem de data. null com menos de 2 avaliações ou sem dobra comum a todas.
 */
export function somaDobrasEmTodas(avaliacoes: Avaliacao[]): { pontos: Ponto[]; serie: { data: string; soma: number }[] } | null {
  if (avaliacoes.length < 2) return null;
  const pontos = PONTOS.filter(
    (p) => ehDobra(p) && avaliacoes.every((a) => a.medidas.some((m) => m.ponto === p)),
  );
  if (pontos.length === 0) return null;
  const serie = [...avaliacoes]
    .sort((x, y) => (x.data < y.data ? -1 : x.data > y.data ? 1 : 0))
    .map((a) => ({
      data: a.data,
      soma: umaCasaArred(pontos.reduce((s, p) => s + a.medidas.find((m) => m.ponto === p)!.valor, 0)),
    }));
  return { pontos, serie };
}

/** Lembrete a partir de 6 semanas desde a última avaliação. Sem nenhuma, não há lembrete. */
export function lembreteMedidas(ultimaData: string | null, hoje: string): string | null {
  if (ultimaData === null) return null;
  return somarDias(ultimaData, SEMANAS_LEMBRETE * 7) <= hoje ? TEXTO_LEMBRETE_MEDIDAS : null;
}
