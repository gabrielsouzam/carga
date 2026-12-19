import { emSemanaDeload } from "@carga/domain";
import type { LinhaCandidata } from "./linhas";

type Ordenavel = Pick<LinhaCandidata, "data" | "criadoEm" | "sessaoId">;

/** Ordem das sessões de um usuário: data local, depois criado_em, depois id. */
export function maisRecente(a: Ordenavel, b: Ordenavel): boolean {
  if (a.data !== b.data) return a.data > b.data;
  if (a.criadoEm !== b.criadoEm) return a.criadoEm > b.criadoEm;
  return a.sessaoId > b.sessaoId;
}

export interface UltimaEscolhida extends LinhaCandidata {
  /** Só havia sessões de deload: serve para pré-preencher, mas não gera sugestão. */
  deload: boolean;
}

/**
 * Última sessão finalizada de cada exercício (por variação), em qualquer treino e ciclo.
 * Ordena por data, depois criado_em, depois id. Sessões abertas nunca contam.
 *
 * Sessões de semana de deload ficam de fora: com metade das séries, elas nunca completam a
 * meta normal e travariam a sugestão na semana seguinte. Só quando o exercício foi feito
 * apenas em deload a última delas é usada, marcada com `deload: true`.
 */
export function escolherUltimasSessoes(
  linhas: LinhaCandidata[],
  deloads: ReadonlySet<string> = new Set(),
): Map<number, UltimaEscolhida> {
  const normais = new Map<number, LinhaCandidata>();
  const deDeload = new Map<number, LinhaCandidata>();
  for (const linha of linhas) {
    if (linha.finalizadaEm === null) continue;
    const mapa = emSemanaDeload(linha.data, deloads) ? deDeload : normais;
    const atual = mapa.get(linha.exercicioId);
    if (!atual || maisRecente(linha, atual)) mapa.set(linha.exercicioId, linha);
  }
  const ultimas = new Map<number, UltimaEscolhida>();
  for (const [id, l] of deDeload) ultimas.set(id, { ...l, deload: true });
  for (const [id, l] of normais) ultimas.set(id, { ...l, deload: false });
  return ultimas;
}
