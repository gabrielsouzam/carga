import { avisoDeload, type SerieParaQueda, segundaDaSemana, semanaDeloadPermitida, somarDias } from "@carga/domain";
import type { DeloadHoje } from "./tipos";

/**
 * Semana de POST /deloads (corpo `{ semanaInicio }`) e de DELETE /deloads/:semanaInicio. Só a
 * semana atual ou a próxima, pela segunda-feira.
 */
export function lerSemanaDeload(valor: unknown, hoje: string): { ok: true; semana: string } | { ok: false; erro: string } {
  if (typeof valor !== "string") return { ok: false, erro: "Informe a semana em semanaInicio (AAAA-MM-DD)." };
  const erro = semanaDeloadPermitida(valor, hoje);
  return erro ? { ok: false, erro } : { ok: true, semana: valor };
}

/** true quando o erro veio do índice deload_usuario_semana_unq (a semana já estava marcada). */
export function ehConflitoDeload(erro: unknown): boolean {
  for (let e: unknown = erro; e instanceof Error; e = e.cause) {
    if (/UNIQUE constraint failed: (deload\.usuario_id|index 'deload_usuario_semana_unq')/.test(e.message)) return true;
  }
  return false;
}

/** Domingo da semana passada: o fim das semanas completas que os avisos olham. */
export function fimSemanasCompletas(hoje: string): string {
  return somarDias(segundaDaSemana(hoje), -1);
}

export function montarDeloadHoje(p: {
  hoje: string;
  cicloInicio: string;
  deloads: ReadonlySet<string>;
  /** Datas das sessões finalizadas desde o início da contagem (inicioContagem). */
  datasFinalizadas: string[];
  /** Séries finalizadas das semanas do aviso por queda (inicioJanelaQueda). */
  seriesFinalizadas: SerieParaQueda[];
  seriesNaSemana: boolean;
}): DeloadHoje {
  const atual = segundaDaSemana(p.hoje);
  return {
    semanaAtual: p.deloads.has(atual),
    proximaSemana: p.deloads.has(somarDias(atual, 7)),
    seriesNaSemana: p.seriesNaSemana,
    aviso: avisoDeload(p),
  };
}
