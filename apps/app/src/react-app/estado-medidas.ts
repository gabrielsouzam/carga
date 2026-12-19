import { CATALOGO_PONTOS, PONTOS, type Ponto, type ValorMedida, somaDobrasEmTodas } from "@carga/domain";
import type { AvaliacaoResposta } from "../worker/api/tipos";
import { lerDecimal } from "./estado-atividade";
import type { PontoGrafico } from "./estado-grafico";
import { MESES, formatarNumero } from "./formatar";

/*
 * Textos e formulário da tela Medidas. As diferenças são texto neutro com sinal: sem cor de
 * melhora ou piora.
 */

export const TEXTO_VAZIO_MEDIDAS = "Nenhuma avaliação registrada.";

const arred = (v: number) => Math.round(v * 10) / 10;

/** "−6 mm", "+0,5 cm", "0 kg". O sinal de menos é o U+2212. */
export function formatarDiferenca(v: number, unidade: string): string {
  const n = arred(v);
  if (n === 0) return `0 ${unidade}`;
  return `${n > 0 ? "+" : "−"}${formatarNumero(Math.abs(n))} ${unidade}`;
}

const dobras = (n: number) => `${n} ${n === 1 ? "dobra" : "dobras"}`;

/**
 * "Soma de 7 dobras: 84 mm, −6 mm". Com anterior e dobras em comum, soma só essas e mostra a
 * diferença; senão, a soma de todas as dobras desta avaliação, sem diferença. null sem dobras.
 */
export function textoSomaDobras(a: AvaliacaoResposta): string | null {
  const c = a.comparacao?.somaDobras;
  if (c) {
    return `Soma de ${dobras(c.pontos)}: ${formatarNumero(c.atual)} mm, ${formatarDiferenca(c.atual - c.anterior, "mm")}`;
  }
  if (a.somaDobras.pontos === 0) return null;
  return `Soma de ${dobras(a.somaDobras.pontos)}: ${formatarNumero(a.somaDobras.soma)} mm`;
}

/** "15 de dez de 2026": as avaliações ficam semanas ou meses distantes. */
export function dataAvaliacao(data: string): string {
  const [ano, mes, dia] = data.split("-").map(Number);
  return `${dia} de ${MESES[mes! - 1]!.slice(0, 3)} de ${ano}`;
}

/** Linha da lista: data e "82,4 kg · 7 dobras · 2 circunferências". */
export function linhaListaAvaliacao(a: AvaliacaoResposta): { data: string; texto: string } {
  const nDobras = a.medidas.filter((m) => m.tipo === "dobra").length;
  const nCirc = a.medidas.length - nDobras;
  const partes = [
    a.pesoKg !== null ? `${formatarNumero(a.pesoKg)} kg` : null,
    nDobras > 0 ? dobras(nDobras) : null,
    nCirc > 0 ? `${nCirc} ${nCirc === 1 ? "circunferência" : "circunferências"}` : null,
  ].filter((p): p is string => p !== null);
  return { data: dataAvaliacao(a.data), texto: partes.join(" · ") };
}

export interface LinhaValor {
  chave: string;
  nome: string;
  valor: string;
  /** Contra a anterior; null quando o ponto não foi medido nas duas. */
  diferenca: string | null;
}

/** Peso e cada medida da avaliação, na ordem do catálogo, com a diferença quando há. */
export function linhasValores(a: AvaliacaoResposta): LinhaValor[] {
  const dif = new Map(a.comparacao?.diferencas.map((d) => [d.ponto, d.valor]));
  const linhas: LinhaValor[] = [];
  if (a.pesoKg !== null) {
    const d = a.comparacao?.diferencaPeso ?? null;
    linhas.push({
      chave: "peso",
      nome: "Peso",
      valor: `${formatarNumero(a.pesoKg)} kg`,
      diferenca: d === null ? null : formatarDiferenca(d, "kg"),
    });
  }
  for (const m of a.medidas) {
    const d = dif.get(m.ponto);
    linhas.push({
      chave: m.ponto,
      nome: m.nome,
      valor: `${formatarNumero(m.valor)} ${m.unidade}`,
      diferenca: d === undefined ? null : formatarDiferenca(d, m.unidade),
    });
  }
  return linhas;
}

/** Os dois grupos do formulário, na ordem do catálogo. */
export const GRUPOS_FORMULARIO: { titulo: string; pontos: Ponto[] }[] = [
  { titulo: "Dobras (mm)", pontos: PONTOS.filter((p) => CATALOGO_PONTOS[p].tipo === "dobra") },
  { titulo: "Circunferências (cm)", pontos: PONTOS.filter((p) => CATALOGO_PONTOS[p].tipo === "circunferencia") },
];

/* Formulário. */

export interface RascunhoAvaliacao {
  data: string;
  /** Como digitado. */
  peso: string;
  valores: Record<Ponto, string>;
  observacao: string;
}

export interface CorpoAvaliacao {
  data: string;
  pesoKg: number | null;
  observacao: string | null;
  medidas: ValorMedida[];
}

/** Rascunho novo (data de hoje, campos vazios) ou da avaliação em edição. */
export function rascunhoInicial(p: { hoje: string; avaliacao?: AvaliacaoResposta }): RascunhoAvaliacao {
  const valores = Object.fromEntries(PONTOS.map((pt) => [pt, ""])) as Record<Ponto, string>;
  const a = p.avaliacao;
  if (!a) return { data: p.hoje, peso: "", valores, observacao: "" };
  for (const m of a.medidas) valores[m.ponto] = formatarNumero(m.valor);
  return {
    data: a.data,
    peso: a.pesoKg === null ? "" : formatarNumero(a.pesoKg),
    valores,
    observacao: a.observacao ?? "",
  };
}

/**
 * Converte o rascunho no corpo do POST ou do PUT. Campo vazio fica de fora. Só confere o que é
 * da digitação (número legível); faixas, casas decimais e data futura são da API, que responde
 * 400 com a mensagem.
 */
export function corpoDoRascunho(
  r: RascunhoAvaliacao,
): { ok: true; corpo: CorpoAvaliacao } | { ok: false; erro: string } {
  const peso = lerDecimal(r.peso);
  if (Number.isNaN(peso)) return { ok: false, erro: "Peso inválido. Use números, como 82,4." };
  const medidas: ValorMedida[] = [];
  for (const ponto of PONTOS) {
    const v = lerDecimal(r.valores[ponto]);
    if (v === null) continue;
    if (Number.isNaN(v)) {
      return { ok: false, erro: `Valor inválido em ${CATALOGO_PONTOS[ponto].nome}. Use números, como 12,5.` };
    }
    medidas.push({ ponto, valor: v });
  }
  const observacao = r.observacao.trim();
  return { ok: true, corpo: { data: r.data, pesoKg: peso, observacao: observacao === "" ? null : observacao, medidas } };
}

/* Gráfico, acima da lista. */

export type OpcaoGraficoMedidas = "peso" | "soma" | Ponto;

/**
 * Escolhas do gráfico: o peso e cada ponto com pelo menos 2 avaliações, e a soma das dobras se
 * houver dobra medida em todas as avaliações. Na ordem: peso, soma e os pontos do catálogo.
 */
export function opcoesGraficoMedidas(avaliacoes: AvaliacaoResposta[]): { valor: OpcaoGraficoMedidas; rotulo: string }[] {
  const opcoes: { valor: OpcaoGraficoMedidas; rotulo: string }[] = [];
  if (avaliacoes.filter((a) => a.pesoKg !== null).length >= 2) opcoes.push({ valor: "peso", rotulo: "Peso" });
  if (somaDobrasEmTodas(avaliacoes)) opcoes.push({ valor: "soma", rotulo: "Soma das dobras" });
  for (const p of PONTOS) {
    if (avaliacoes.filter((a) => a.medidas.some((m) => m.ponto === p)).length >= 2) {
      opcoes.push({ valor: p, rotulo: CATALOGO_PONTOS[p].nome });
    }
  }
  return opcoes;
}

function juntarNomes(nomes: string[]): string {
  return nomes.length <= 1 ? (nomes[0] ?? "") : `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`;
}

/**
 * Série do gráfico, da mais antiga para a mais recente. A soma das dobras usa só as dobras
 * presentes em todas as avaliações (somaDobrasEmTodas) e a nota diz quantas e quais entraram.
 */
export function graficoMedidas(
  avaliacoes: AvaliacaoResposta[],
  opcao: OpcaoGraficoMedidas,
): { rotuloEixo: string; pontos: PontoGrafico[]; nota: string | null } {
  const ponto = (data: string, y: number, unidade: string): PontoGrafico => ({
    x: data,
    y,
    texto: `${dataAvaliacao(data)} · ${formatarNumero(y)} ${unidade}`,
  });
  // A API manda da mais recente para a mais antiga.
  const emOrdem = [...avaliacoes].reverse();
  if (opcao === "soma") {
    const soma = somaDobrasEmTodas(avaliacoes);
    if (!soma) return { rotuloEixo: "Soma das dobras (mm)", pontos: [], nota: null };
    const n = soma.pontos.length;
    const nomes = juntarNomes(soma.pontos.map((p) => CATALOGO_PONTOS[p].nome));
    return {
      rotuloEixo: "Soma das dobras (mm)",
      pontos: soma.serie.map((s) => ponto(s.data, s.soma, "mm")),
      nota: `Soma de ${n} ${n === 1 ? "dobra presente" : "dobras presentes"} em todas as avaliações: ${nomes}.`,
    };
  }
  if (opcao === "peso") {
    return {
      rotuloEixo: "Peso (kg)",
      pontos: emOrdem.filter((a) => a.pesoKg !== null).map((a) => ponto(a.data, a.pesoKg!, "kg")),
      nota: null,
    };
  }
  const info = CATALOGO_PONTOS[opcao];
  const pontos: PontoGrafico[] = [];
  for (const a of emOrdem) {
    const m = a.medidas.find((x) => x.ponto === opcao);
    if (m) pontos.push(ponto(a.data, m.valor, info.unidade));
  }
  return { rotuloEixo: `${info.nome} (${info.unidade})`, pontos, nota: null };
}
