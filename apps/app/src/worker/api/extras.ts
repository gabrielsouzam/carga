import { extrasDisponiveis, type MetaExtra, metaDoExtra } from "@carga/domain";
import type { LinhaExercicioCatalogo, LinhaItem, LinhaItemComOpcoes, LinhaOpcao, LinhaSerie } from "./linhas";
import type { ExtraDisponivel } from "./tipos";

/* Exercício extra: um item que só existe numa sessão (item_treino.sessao_id). */

/** Ids dos itens extras. */
export const idsExtras = (itens: LinhaItem[]): Set<number> =>
  new Set(itens.filter((i) => i.sessaoId !== null).map((i) => i.id));

/** Corpo do POST: { exercicioId }. */
export function lerExtra(corpo: unknown): { ok: true; exercicioId: number } | { ok: false; erro: string } {
  const id = (corpo as { exercicioId?: unknown } | null)?.exercicioId;
  if (!Number.isInteger(id) || (id as number) <= 0) {
    return { ok: false, erro: "exercicioId deve ser um inteiro maior que 0." };
  }
  return { ok: true, exercicioId: id as number };
}

/** O que ainda pode entrar na sessão. `itens`, `opcoes` e `series` são os dela, com os extras. */
export function montarExtrasDisponiveis(
  catalogo: LinhaExercicioCatalogo[],
  itens: LinhaItem[],
  opcoes: LinhaOpcao[],
  series: LinhaSerie[],
): ExtraDisponivel[] {
  const emUso = itens.map((i) => ({
    padrao: opcoes.find((o) => o.itemId === i.id && o.padrao)?.exercicioId ?? null,
    registrados: series.filter((s) => s.itemId === i.id).map((s) => s.exercicioId),
  }));
  return extrasDisponiveis(catalogo, emUso).map((e) => ({
    exercicioId: e.exercicioId,
    nome: e.nome,
    musculo: e.direto[0] ?? null,
  }));
}

/** metaDoExtra a partir das linhas do plano e do catálogo. */
export function metaParaExtra(
  exercicio: LinhaExercicioCatalogo,
  itensDoPlano: LinhaItemComOpcoes[],
  catalogo: LinhaExercicioCatalogo[],
  treinoId: number,
): MetaExtra {
  const porId = new Map(catalogo.map((e) => [e.exercicioId, e]));
  const itens = itensDoPlano.map((i) => ({
    ...i,
    opcoes: i.exercicioIds.map((id) => ({ exercicioId: id, direto: porId.get(id)?.direto ?? [] })),
  }));
  return metaDoExtra(exercicio, itens, treinoId);
}
