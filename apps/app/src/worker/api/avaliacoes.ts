import {
  CATALOGO_PONTOS,
  type Ponto,
  type ValorMedida,
  anteriorPorData,
  compararAvaliacoes,
  ordenarMedidas,
  somaDobras,
  validarAvaliacao,
} from "@carga/domain";
import type { LinhaAvaliacao } from "./linhas";
import { lerTextoObservacao } from "./observacao";
import type { AvaliacaoResposta, MedidaResposta } from "./tipos";

/** O que se grava de uma avaliação: data, peso, observação e todas as medidas. */
export interface CamposAvaliacao {
  data: string;
  pesoKg: number | null;
  observacao: string | null;
  medidas: ValorMedida[];
}

type Lida = { ok: true; avaliacao: CamposAvaliacao } | { ok: false; erro: string };

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const umaCasa = (v: number) => Math.round(v * 10) / 10;

/**
 * Corpo do POST /avaliacoes e do PUT /avaliacoes/:id (que substitui tudo):
 * `{ data, pesoKg?, observacao?, medidas: [{ ponto, valor }] }`. Confere os tipos JSON aqui e
 * os limites com validarAvaliacao. Os valores são gravados arredondados a uma casa, para não
 * guardar o resíduo do ponto flutuante.
 */
export function lerAvaliacao(corpo: unknown, hoje: string): Lida {
  if (!ehObjeto(corpo)) return { ok: false, erro: "Corpo da requisição inválido." };
  if (typeof corpo.data !== "string") return { ok: false, erro: "Data inválida. Use AAAA-MM-DD." };
  const peso = corpo.pesoKg ?? null;
  if (peso !== null && typeof peso !== "number") return { ok: false, erro: "pesoKg deve ser um número ou nulo." };
  const obs = lerTextoObservacao(corpo.observacao ?? null);
  if (!obs.ok) return obs;
  const lista = corpo.medidas ?? [];
  if (!Array.isArray(lista)) return { ok: false, erro: "medidas deve ser uma lista." };
  const medidas: { ponto: string; valor: number }[] = [];
  for (const m of lista) {
    if (!ehObjeto(m) || typeof m.ponto !== "string" || typeof m.valor !== "number") {
      return { ok: false, erro: "Cada medida deve ter ponto (texto) e valor (número)." };
    }
    medidas.push({ ponto: m.ponto, valor: m.valor });
  }
  const erro = validarAvaliacao({ data: corpo.data, pesoKg: peso, medidas }, hoje);
  if (erro) return { ok: false, erro };
  return {
    ok: true,
    avaliacao: {
      data: corpo.data,
      pesoKg: peso === null ? null : umaCasa(peso),
      observacao: obs.observacao,
      // validarAvaliacao já garantiu que todo ponto é do catálogo.
      medidas: ordenarMedidas(medidas.map((m) => ({ ponto: m.ponto as Ponto, valor: umaCasa(m.valor) }))),
    },
  };
}

/** true quando o erro veio do índice avaliacao_usuario_data_unq (já há avaliação nesta data). */
export function ehConflitoAvaliacao(erro: unknown): boolean {
  for (let e: unknown = erro; e instanceof Error; e = e.cause) {
    if (/UNIQUE constraint failed: (avaliacao\.usuario_id|index 'avaliacao_usuario_data_unq')/.test(e.message)) {
      return true;
    }
  }
  return false;
}

export const ERRO_DATA_USADA = "Já existe uma avaliação nesta data.";

function medidaResposta(m: ValorMedida): MedidaResposta {
  const { nome, tipo, unidade } = CATALOGO_PONTOS[m.ponto];
  return { ponto: m.ponto, nome, tipo, unidade, valor: m.valor };
}

/**
 * Avaliações da mais recente para a mais antiga, por data, cada uma comparada com a anterior
 * por data (não pela ordem de criação).
 */
export function montarAvaliacoes(linhas: LinhaAvaliacao[]): AvaliacaoResposta[] {
  return [...linhas]
    .sort((a, b) => b.data.localeCompare(a.data))
    .map((l) => {
      const anterior = anteriorPorData(linhas, l);
      const c = anterior ? compararAvaliacoes(l, anterior) : null;
      return {
        id: l.id,
        data: l.data,
        pesoKg: l.pesoKg,
        observacao: l.observacao,
        medidas: ordenarMedidas(l.medidas).map(medidaResposta),
        somaDobras: somaDobras(l.medidas),
        comparacao: c && {
          somaDobras: c.somaDobras,
          diferencas: c.diferencas.map(medidaResposta),
          diferencaPeso: c.diferencaPeso,
        },
      };
    });
}
