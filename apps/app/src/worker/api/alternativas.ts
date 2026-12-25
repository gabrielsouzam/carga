import { alternativasDoItem } from "@carga/domain";
import type { LinhaExercicioCatalogo, LinhaOpcao } from "./linhas";

/*
 * Alternativas de cada item: exercícios do catálogo com músculo direto em comum com as
 * opções do item (alternativasDoItem). Saem no formato de LinhaOpcao, com padrao false,
 * para a montagem do treino, a validação da série e a contagem do que falta tratarem uma
 * alternativa como mais uma variação do item.
 *
 * `extras` são os ids dos itens extras da sessão. Um extra não tem alternativas (para trocar,
 * remove-se e adiciona-se outro), e o exercício dele sai das alternativas dos outros itens:
 * uma sessão não tem o mesmo exercício em dois itens.
 */
export function alternativasDosItens(
  opcoes: LinhaOpcao[],
  catalogo: LinhaExercicioCatalogo[],
  extras: ReadonlySet<number>,
): LinhaOpcao[] {
  const porId = new Map(catalogo.map((e) => [e.exercicioId, e]));
  const diretos = (id: number) => ({ exercicioId: id, direto: porId.get(id)?.direto ?? [] });
  const itens = [...new Set(opcoes.map((o) => o.itemId))].filter((id) => !extras.has(id));
  const comoExtra = new Set(opcoes.filter((o) => extras.has(o.itemId)).map((o) => o.exercicioId));
  return itens.flatMap((itemId) => {
    const doItem = opcoes.filter((o) => o.itemId === itemId).map((o) => diretos(o.exercicioId));
    const livres = alternativasDoItem(doItem, catalogo).filter((id) => !comoExtra.has(id));
    return livres.map((id) => {
      const { exercicioId, nome, nomeCurto, tipoCarga, porLado, incremento } = porId.get(id)!;
      return { itemId, exercicioId, nome, nomeCurto, padrao: false, tipoCarga, porLado, incremento };
    });
  });
}
