import type { FaixaRir, MetaItem } from "./tipos";

/** Semanas iniciais do ciclo em que o RIR alvo é mais conservador. */
export const SEMANAS_ADAPTACAO = 2;
export const RIR_ADAPTACAO: FaixaRir = { min: 2, max: 3 };

const MS_POR_DIA = 24 * 60 * 60 * 1000;

function paraDiaUtc(data: string): number {
  const [ano, mes, dia] = data.split("-").map(Number);
  if (!ano || !mes || !dia) throw new Error(`Data inválida: ${data}`);
  return Date.UTC(ano, mes - 1, dia);
}

/**
 * Semana do ciclo (começando em 1) para uma data.
 * As datas são strings YYYY-MM-DD, sem fuso, para evitar erro de virada de dia.
 */
export function semanaDoCiclo(dataInicio: string, data: string): number {
  const dias = Math.floor((paraDiaUtc(data) - paraDiaUtc(dataInicio)) / MS_POR_DIA);
  if (dias < 0) throw new Error("A data é anterior ao início do ciclo");
  return Math.floor(dias / 7) + 1;
}

export function emAdaptacao(semana: number): boolean {
  return semana <= SEMANAS_ADAPTACAO;
}

/** RIR alvo de um item na semana do ciclo. */
export function alvoRir(meta: MetaItem, semana: number): FaixaRir {
  if (emAdaptacao(semana)) return RIR_ADAPTACAO;
  return { min: meta.rirMin, max: meta.rirMax };
}
