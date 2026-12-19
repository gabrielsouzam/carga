/*
 * Cálculo dos gráficos: escalas, pontos, ticks e caminho da linha, para o SVG desenhado à mão
 * em telas/Grafico.tsx. O eixo x é por data (dias entre as datas), não por índice; o eixo y
 * cobre o mínimo e o máximo com folga, sem começar em zero (só as barras partem do zero).
 */

export const LARGURA_GRAFICO = 390;
export const ALTURA_GRAFICO = 180;
export const MARGENS_GRAFICO = { topo: 10, direita: 12, baixo: 24, esquerda: 40 };
/** Distância mínima entre dois rótulos de data, em unidades do viewBox. */
export const ESPACO_ROTULO_X = 48;
export const MAX_ROTULOS_X = 4;

export const TEXTO_POUCOS_REGISTROS = "Precisa de pelo menos 2 registros";

export interface PontoGrafico {
  /** YYYY-MM-DD. */
  x: string;
  y: number;
  /** Desenhado como círculo sem preenchimento e fora da linha (deload). */
  vazado?: boolean;
  /** Linha de texto mostrada abaixo do gráfico ao tocar no ponto. */
  texto: string;
  /** Segundo valor da mesma data (o planejado do volume); null não desenha o traço. */
  extra?: number | null;
}

export interface PontoEscalado extends PontoGrafico {
  cx: number;
  cy: number;
  /** Altura do `extra`, ou null. */
  cyExtra: number | null;
}

export interface Escala {
  pontos: PontoEscalado[];
  /** Linha pelos pontos não vazados. */
  caminho: string;
  /** Do menor (embaixo) para o maior. */
  ticksY: { valor: number; py: number }[];
  ticksX: { rotulo: string; px: number; ancora: "start" | "middle" | "end" }[];
  /** Altura do zero nas barras (ou o pé do eixo). */
  base: number;
  larguraBarra: number;
  /** Largura da faixa de cada coluna: o planejado é um traço dessa largura, em degraus. */
  larguraFaixa: number;
  area: { x0: number; x1: number; y0: number; y1: number };
}

export interface OpcoesEscala {
  largura?: number;
  altura?: number;
  /** Colunas centradas por data, com o eixo y a partir do zero. */
  barras?: boolean;
  /** Passos permitidos para os ticks do eixo y (por exemplo, segundos). */
  passos?: number[];
}

/** Remove o resíduo do ponto flutuante (0.30000000000000004 → 0.3). */
const limpo = (v: number) => Number(v.toFixed(10));

/** Passos 1, 2 e 5 × 10ⁿ, em ordem crescente, em torno da faixa. */
function passosRedondos(faixa: number): number[] {
  const e = Math.floor(Math.log10(faixa)) - 2;
  const passos: number[] = [];
  for (let i = e; i <= e + 3; i++) for (const m of [1, 2, 5]) passos.push(limpo(m * 10 ** i));
  return passos;
}

/**
 * Faixa e ticks do eixo y: de 3 a 5 valores redondos. A faixa cobre o mínimo e o máximo com
 * 10% de folga e vai de um tick a outro. Com todos os valores iguais, a faixa fica simétrica em
 * torno do valor, sem dividir por zero.
 */
export function ticksY(
  minimo: number,
  maximo: number,
  opcoes: { passos?: number[]; incluirZero?: boolean } = {},
): { min: number; max: number; valores: number[] } {
  const lo0 = opcoes.incluirZero ? Math.min(0, minimo) : minimo;
  const hi0 = opcoes.incluirZero ? Math.max(0, maximo) : maximo;
  const faixa = hi0 - lo0;

  if (faixa === 0) {
    const desejado = hi0 === 0 ? 1 : Math.abs(hi0) * 0.05;
    const lista = opcoes.passos ?? passosRedondos(Math.abs(hi0) || 1);
    const passo = lista.find((p) => p >= desejado) ?? lista.at(-1)!;
    const min = limpo(hi0 - 2 * passo);
    const max = limpo(hi0 + 2 * passo);
    const valores: number[] = [];
    for (let v = Math.ceil(min / passo) * passo; v <= max + 1e-9; v += passo) valores.push(limpo(v));
    return { min, max, valores };
  }

  const lo = opcoes.incluirZero && lo0 === 0 ? 0 : lo0 - faixa * 0.1;
  const hi = hi0 + faixa * 0.1;
  const lista = opcoes.passos ?? passosRedondos(faixa);
  let escolhido: { a: number; b: number; passo: number } | null = null;
  for (const passo of lista) {
    const a = limpo(Math.floor(lo / passo) * passo);
    const b = limpo(Math.ceil(hi / passo) * passo);
    const n = Math.round((b - a) / passo) + 1;
    if (n > 5) continue;
    if (n >= 3 || !escolhido) escolhido = { a, b, passo };
    if (n >= 3) break;
  }
  if (!escolhido) {
    const passo = lista.at(-1)!;
    escolhido = { a: limpo(Math.floor(lo / passo) * passo), b: limpo(Math.ceil(hi / passo) * passo), passo };
  }
  const { a, b, passo } = escolhido;
  const valores: number[] = [];
  for (let i = 0; limpo(a + i * passo) <= b; i++) valores.push(limpo(a + i * passo));
  return { min: a, max: b, valores };
}

/** Dias desde 1970, só para medir distância entre datas YYYY-MM-DD (sem fuso). */
function dia(data: string): number {
  const [ano, mes, d] = data.split("-").map(Number);
  return Date.UTC(ano!, mes! - 1, d!) / 86_400_000;
}

/** "07/03". */
export function dataEixo(data: string): string {
  const [, mes, d] = data.split("-");
  return `${d}/${mes}`;
}

const f = (n: number) => n.toFixed(1);

export function escalaGrafico(pontos: PontoGrafico[], opcoes: OpcoesEscala = {}): Escala {
  const largura = opcoes.largura ?? LARGURA_GRAFICO;
  const altura = opcoes.altura ?? ALTURA_GRAFICO;
  const area = {
    x0: MARGENS_GRAFICO.esquerda,
    x1: largura - MARGENS_GRAFICO.direita,
    y0: MARGENS_GRAFICO.topo,
    y1: altura - MARGENS_GRAFICO.baixo,
  };
  const larguraArea = area.x1 - area.x0;

  // Nas barras, meia coluna de folga em cada ponta para a coluna não sair da área.
  const folga = opcoes.barras && pontos.length > 0 ? larguraArea / (2 * pontos.length) : 0;
  const larguraBarra = opcoes.barras && pontos.length > 0 ? (larguraArea / pontos.length) * 0.6 : 0;
  const dias = pontos.map((p) => dia(p.x));
  const d0 = Math.min(...dias);
  const d1 = Math.max(...dias);
  const px = (d: number) =>
    d1 === d0 ? (area.x0 + area.x1) / 2 : area.x0 + folga + ((d - d0) / (d1 - d0)) * (larguraArea - 2 * folga);

  const valores = [
    ...pontos.map((p) => p.y),
    ...pontos.map((p) => p.extra).filter((v): v is number => v !== null && v !== undefined),
  ];
  const t =
    valores.length === 0
      ? { min: 0, max: 1, valores: [0, 1] }
      : ticksY(Math.min(...valores), Math.max(...valores), { passos: opcoes.passos, incluirZero: opcoes.barras });
  const py = (v: number) => area.y1 - ((v - t.min) / (t.max - t.min)) * (area.y1 - area.y0);

  const escalados: PontoEscalado[] = pontos.map((p, i) => ({
    ...p,
    vazado: p.vazado ?? false,
    cx: px(dias[i]!),
    cy: py(p.y),
    cyExtra: p.extra === null || p.extra === undefined ? null : py(p.extra),
  }));

  const caminho = escalados
    .filter((p) => !p.vazado)
    .map((p, i) => `${i === 0 ? "M" : "L"}${f(p.cx)},${f(p.cy)}`)
    .join(" ");

  return {
    pontos: escalados,
    caminho,
    ticksY: t.valores.map((valor) => ({ valor, py: py(valor) })),
    ticksX: rotulosX(escalados, area),
    base: py(Math.max(t.min, Math.min(0, t.max))),
    larguraBarra,
    larguraFaixa: opcoes.barras && pontos.length > 0 ? larguraArea / pontos.length : 0,
    area,
  };
}

/** Até 4 rótulos de data espaçados por igual entre as datas, descartando os que encostam no anterior. */
function rotulosX(pontos: PontoEscalado[], area: Escala["area"]): Escala["ticksX"] {
  const unicos: PontoEscalado[] = [];
  for (const p of pontos) if (!unicos.some((u) => u.x === p.x)) unicos.push(p);
  if (unicos.length === 0) return [];
  const k = Math.min(MAX_ROTULOS_X, unicos.length);
  const indices = k === 1 ? [0] : [...new Set(Array.from({ length: k }, (_, i) => Math.round((i * (unicos.length - 1)) / (k - 1))))];
  const escolhidos: PontoEscalado[] = [];
  for (const i of indices) {
    const p = unicos[i]!;
    const ultimo = escolhidos.at(-1);
    if (!ultimo || p.cx - ultimo.cx >= ESPACO_ROTULO_X) escolhidos.push(p);
  }
  return escolhidos.map((p) => ({
    rotulo: dataEixo(p.x),
    px: p.cx,
    ancora: p.cx - area.x0 < 20 ? "start" : area.x1 - p.cx < 20 ? "end" : "middle",
  }));
}

/** Com 0 ou 1 ponto na linha (os vazados não contam), o gráfico dá lugar à frase. */
export function graficoVisivel(pontos: PontoGrafico[]): boolean {
  return pontos.filter((p) => !p.vazado).length >= 2;
}

/** Segundos como "5:07". */
export function formatarMinSeg(segundos: number): string {
  const s = Math.round(segundos);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Passos para um eixo em segundos (ritmo): 5 s a 10 min. */
export const PASSOS_SEGUNDOS = [5, 10, 15, 30, 60, 120, 300, 600];
