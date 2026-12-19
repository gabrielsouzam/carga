import { type Musculo, somarDias } from "@carga/domain";
import type { RespostaHistoricoVolume, RespostaVolume, VolumeResposta } from "../worker/api/tipos";
import { type PontoGrafico, dataEixo } from "./estado-grafico";
import { MESES, formatarNumero } from "./formatar";

/*
 * Cálculos da tela Volume da semana: intervalo, textos, barra e navegação entre semanas.
 * Sem metas próprias: o planejado é o do plano, e ficar abaixo dele não gera aviso.
 */

export const TEXTO_SEMANA_VAZIA = "Nenhuma série registrada nesta semana.";

function partes(data: string) {
  const [ano, mes, dia] = data.split("-").map(Number);
  return { ano: ano!, mes: MESES[mes! - 1]!, dia: dia! };
}

/** "14 a 20 de dezembro"; "30 de novembro a 6 de dezembro"; com os anos se a semana vira o ano. */
export function intervaloSemana(inicio: string): string {
  const a = partes(inicio);
  const b = partes(somarDias(inicio, 6));
  if (a.ano !== b.ano) return `${a.dia} de ${a.mes} de ${a.ano} a ${b.dia} de ${b.mes} de ${b.ano}`;
  if (a.mes !== b.mes) return `${a.dia} de ${a.mes} a ${b.dia} de ${b.mes}`;
  return `${a.dia} a ${b.dia} de ${b.mes}`;
}

/** "7,5 de 10": total feito e total planejado. */
export function textoVolume(feito: VolumeResposta, planejado: VolumeResposta): string {
  return `${formatarNumero(feito.total)} de ${formatarNumero(planejado.total)}`;
}

/** "6 diretas · 3 indiretas". */
export function textoDiretasIndiretas(v: VolumeResposta): string {
  const d = `${v.diretas} ${v.diretas === 1 ? "direta" : "diretas"}`;
  const i = `${v.indiretas} ${v.indiretas === 1 ? "indireta" : "indiretas"}`;
  return `${d} · ${i}`;
}

/**
 * Larguras da barra, em frações de 0 a 1. Até o planejado, o destaque é o quanto foi feito.
 * Acima dele, a barra inteira representa o feito: o destaque vai até o planejado e o resto é
 * neutro. Sem planejado, tudo o que foi feito é neutro.
 */
export function barraVolume(feito: number, planejado: number): { destaque: number; excedente: number } {
  if (planejado <= 0) return { destaque: 0, excedente: feito > 0 ? 1 : 0 };
  if (feito <= planejado) return { destaque: feito / planejado, excedente: 0 };
  return { destaque: planejado / feito, excedente: (feito - planejado) / feito };
}

/** Segundas-feiras da semana anterior e da seguinte; a seguinte não passa da semana atual. */
export function navegacaoSemana(inicio: string, inicioSemanaAtual: string): { anterior: string; seguinte: string | null } {
  return { anterior: somarDias(inicio, -7), seguinte: inicio < inicioSemanaAtual ? somarDias(inicio, 7) : null };
}

/** Nenhuma série registrada na semana, direta ou indireta. */
export function semanaVazia(r: Pick<RespostaVolume, "musculos">): boolean {
  return r.musculos.every((m) => m.feito.diretas === 0 && m.feito.indiretas === 0);
}

/* Gráfico das últimas semanas, abaixo da tabela. */

/** Os músculos para a escolha do gráfico, na ordem de MUSCULOS; o primeiro é o padrão. */
export function opcoesMusculo(r: RespostaHistoricoVolume): { musculo: Musculo; nome: string }[] {
  return (r.semanas[0]?.musculos ?? []).map(({ musculo, nome }) => ({ musculo, nome }));
}

const series = (n: number) => (n === 1 ? "série" : "séries");

/**
 * Uma barra por semana com o total feito e o planejado como linha fina (null antes do ciclo).
 * A semana de deload é vazada; a atual fica marcada como em andamento no texto.
 */
export function graficoVolume(r: RespostaHistoricoVolume, musculo: Musculo): PontoGrafico[] {
  return r.semanas.map((s) => {
    const m = s.musculos.find((x) => x.musculo === musculo)!;
    const feito = formatarNumero(m.feito.total);
    const quanto = m.planejado
      ? `${feito} de ${formatarNumero(m.planejado.total)} ${series(m.planejado.total)}`
      : `${feito} ${series(m.feito.total)}`;
    const marca = s.deload ? " · deload" : s.emAndamento ? " · em andamento" : "";
    return {
      x: s.inicio,
      y: m.feito.total,
      extra: m.planejado?.total ?? null,
      vazado: s.deload,
      texto: `${dataEixo(s.inicio)} · ${quanto}${marca}`,
    };
  });
}

/** O gráfico aparece com pelo menos 2 semanas com séries feitas daquele músculo. */
export function volumeVisivel(pontos: PontoGrafico[]): boolean {
  return pontos.filter((p) => p.y > 0).length >= 2;
}
