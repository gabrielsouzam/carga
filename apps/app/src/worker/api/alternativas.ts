import { alternativasDoItem } from "@carga/domain";
import type { LinhaExercicioCatalogo, LinhaOpcao } from "./linhas";

/*
 * Alternativas de cada item: exercícios do catálogo com músculo direto em comum com as
 * opções do item (alternativasDoItem). Saem no formato de LinhaOpcao, com padrao false,
 * para a montagem do treino, a validação da série e a contagem do que falta tratarem uma
 * alternativa como mais uma variação do item.
 */
export function alternativasDosItens(opcoes: LinhaOpcao[], catalogo: LinhaExercicioCatalogo[]): LinhaOpcao[] {
  const porId = new Map(catalogo.map((e) => [e.exercicioId, e]));
  const diretos = (id: number) => ({ exercicioId: id, direto: porId.get(id)?.direto ?? [] });
  const itens = [...new Set(opcoes.map((o) => o.itemId))];
  return itens.flatMap((itemId) => {
    const doItem = opcoes.filter((o) => o.itemId === itemId).map((o) => diretos(o.exercicioId));
    return alternativasDoItem(doItem, catalogo).map((id) => {
      const { exercicioId, nome, nomeCurto, tipoCarga, porLado, incremento } = porId.get(id)!;
      return { itemId, exercicioId, nome, nomeCurto, padrao: false, tipoCarga, porLado, incremento };
    });
  });
}
