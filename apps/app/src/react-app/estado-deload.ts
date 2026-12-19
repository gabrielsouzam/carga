import { segundaDaSemana, somarDias } from "@carga/domain";
import type { RespostaHoje, RespostaVolume } from "../worker/api/tipos";

/*
 * Textos e decisões do deload nas telas: a linha da tela Hoje, o rótulo da meta e a anotação
 * do volume. Sem cor de alerta: a linha é uma nota discreta abaixo da faixa da semana.
 */

export const ROTULO_DELOAD = "Deload";
export const ANOTACAO_VOLUME_DELOAD = "Planejado da semana de deload: metade das séries.";

export interface AcaoDeload {
  rotulo: string;
  metodo: "POST" | "DELETE";
  /** Segunda-feira da semana. */
  semana: string;
}

export interface LinhaDeload {
  texto: string;
  acoes: AcaoDeload[];
}

/**
 * A linha de deload da tela Hoje, ou null. Com a semana atual (ou a próxima) marcada, mostra
 * isso com "Desfazer". Senão, com aviso, oferece fazer nesta semana e, se a semana já tem
 * séries registradas, também na próxima.
 */
export function linhaDeload(dados: Pick<RespostaHoje, "data" | "deload">): LinhaDeload | null {
  const atual = segundaDaSemana(dados.data);
  const proxima = somarDias(atual, 7);
  const { semanaAtual, proximaSemana, seriesNaSemana, aviso } = dados.deload;
  if (semanaAtual) {
    const desfazer: AcaoDeload = { rotulo: "Desfazer", metodo: "DELETE", semana: atual };
    if (!proximaSemana) return { texto: "Semana de deload: metade das séries", acoes: [desfazer] };
    return {
      texto: "Semana de deload: metade das séries. A próxima também.",
      acoes: [desfazer, { rotulo: "Desfazer a próxima", metodo: "DELETE", semana: proxima }],
    };
  }
  if (proximaSemana) {
    return { texto: "Deload na próxima semana", acoes: [{ rotulo: "Desfazer", metodo: "DELETE", semana: proxima }] };
  }
  if (!aviso) return null;
  const acoes: AcaoDeload[] = [{ rotulo: "Fazer deload nesta semana", metodo: "POST", semana: atual }];
  if (seriesNaSemana) acoes.push({ rotulo: "Na próxima semana", metodo: "POST", semana: proxima });
  return { texto: aviso.texto, acoes };
}

/** "Deload" ao lado da meta, na semana de deload. */
export function rotuloDeload(deload: boolean): string | null {
  return deload ? ROTULO_DELOAD : null;
}

/** Anotação da tela Volume quando a semana é de deload. */
export function anotacaoVolume(r: Pick<RespostaVolume, "deload">): string | null {
  return r.deload ? ANOTACAO_VOLUME_DELOAD : null;
}
