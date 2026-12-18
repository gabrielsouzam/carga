import type { LinhaCandidata } from "./linhas";

function maisRecente(a: LinhaCandidata, b: LinhaCandidata): boolean {
  if (a.data !== b.data) return a.data > b.data;
  if (a.criadoEm !== b.criadoEm) return a.criadoEm > b.criadoEm;
  return a.sessaoId > b.sessaoId;
}

/**
 * Última sessão finalizada de cada exercício (por variação), em qualquer treino e ciclo.
 * Ordena por data, depois criado_em, depois id. Sessões abertas nunca contam.
 */
export function escolherUltimasSessoes(linhas: LinhaCandidata[]): Map<number, LinhaCandidata> {
  const ultimas = new Map<number, LinhaCandidata>();
  for (const linha of linhas) {
    if (linha.finalizadaEm === null) continue;
    const atual = ultimas.get(linha.exercicioId);
    if (!atual || maisRecente(linha, atual)) ultimas.set(linha.exercicioId, linha);
  }
  return ultimas;
}
