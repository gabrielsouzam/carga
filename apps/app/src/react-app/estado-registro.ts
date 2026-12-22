import type { Lado, TipoCarga } from "@carga/domain";
import type { ItemDoTreino, OpcaoDoItem, SerieFeita, SerieGravada } from "../worker/api/tipos";
import { cargaComUnidade, listaReps, valorCarga } from "./estado-treino";
import { formatarNumero } from "./formatar";

/*
 * Cálculos da tela Registro de série. Funções puras: o componente guarda só os rascunhos
 * (valores ainda não confirmados) e a linha selecionada; o resto sai daqui.
 */

export type Campo = "carga" | "reps" | "rir";

export interface Valores {
  carga: number | null;
  reps: number | null;
  rir: number | null;
}

/** Valores ainda não gravados, por chave de linha. */
export type Rascunhos = Record<string, Valores>;

export interface Linha {
  /** item:exercício:número:lado. O exercício entra para a troca de variação não misturar rascunhos. */
  chave: string;
  numero: number;
  lado: Lado | null;
  /** A série no servidor, se já foi registrada nesta sessão. */
  gravada: SerieGravada | null;
  /** O que a linha mostra: rascunho, senão o gravado, senão o pré-preenchimento. */
  valores: Valores;
  /** A mesma série e o mesmo lado na última sessão desta variação. */
  ultima: SerieFeita | null;
}

const VAZIO: Valores = { carga: null, reps: null, rir: null };
export const RIR_MAXIMO = 5;

export const chaveLinha = (itemId: number, exercicioId: number, numero: number, lado: Lado | null) =>
  `${itemId}:${exercicioId}:${numero}:${lado ?? "-"}`;

const arredondar = (n: number) => Math.round(n * 100) / 100;

/**
 * Pré-preenchimento de uma vaga com a última sessão da variação, usado enquanto nenhuma
 * série anterior do mesmo lado foi feita nesta sessão (veja `linhasRegistro`): a carga é a
 * nova carga da sugestão, se houver, senão a da mesma série e lado; reps e RIR vêm da
 * mesma série e lado. Se a última sessão teve menos séries, usa a última daquele lado.
 * Sem histórico, tudo vazio.
 */
export function preencher(op: OpcaoDoItem, numero: number, lado: Lado | null): Valores {
  const doLado = (op.ultima?.series ?? []).filter((s) => s.lado === lado);
  const base = doLado.find((s) => s.numero === numero) ?? doLado[doLado.length - 1];
  if (!base) return VAZIO;
  return { carga: op.sugestao ? op.sugestao.novaCarga : base.carga, reps: base.reps, rir: base.rir };
}

/**
 * Uma linha por série, ou por série e lado (E antes de D), com o que cada uma mostra. Uma
 * vaga sem rascunho e sem registro mostra os valores da série feita nesta sessão logo
 * antes dela (o maior número menor, do mesmo lado); sem nenhuma, o pré-preenchimento da
 * última sessão.
 */
export function linhasRegistro(
  item: ItemDoTreino,
  op: OpcaoDoItem,
  seriesSessao: SerieGravada[],
  rascunhos: Rascunhos,
): Linha[] {
  const lados: (Lado | null)[] = op.porLado ? ["E", "D"] : [null];
  const linhas: Linha[] = [];
  for (let numero = 1; numero <= item.meta.series; numero++) {
    for (const lado of lados) {
      const chave = chaveLinha(item.id, op.exercicioId, numero, lado);
      const gravada =
        seriesSessao.find(
          (s) => s.itemId === item.id && s.exercicioId === op.exercicioId && s.numero === numero && s.lado === lado,
        ) ?? null;
      const anterior = seriesSessao
        .filter(
          (s) =>
            s.itemId === item.id && s.exercicioId === op.exercicioId && s.lado === lado && s.numero < numero,
        )
        .sort((a, b) => b.numero - a.numero)[0];
      const base = gravada ?? anterior;
      const valores =
        rascunhos[chave] ?? (base ? { carga: base.carga, reps: base.reps, rir: base.rir } : preencher(op, numero, lado));
      const ultima = op.ultima?.series.find((s) => s.numero === numero && s.lado === lado) ?? null;
      linhas.push({ chave, numero, lado, gravada, valores, ultima });
    }
  }
  return linhas;
}

/** A linha em edição: a selecionada, senão a primeira sem registro. null: todas registradas. */
export function serieAtiva(linhas: Linha[], selecionada: string | null): Linha | null {
  return linhas.find((l) => l.chave === selecionada) ?? linhas.find((l) => !l.gravada) ?? null;
}

export const completa = (v: Valores): v is { carga: number; reps: number; rir: number } =>
  v.carga !== null && v.reps !== null && v.rir !== null;

/**
 * Rascunhos depois de confirmar uma série: o rascunho dela sai (vale o gravado). As
 * próximas séries não ganham rascunho: sem um digitado, `linhasRegistro` já as preenche
 * com a última série feita.
 */
export function aposConfirmar(confirmada: Pick<Linha, "chave">, rascunhos: Rascunhos): Rascunhos {
  const { [confirmada.chave]: _, ...resto } = rascunhos;
  return resto;
}

export interface ContextoPasso {
  incremento: number;
  repsMin: number;
  /** RIR alvo de hoje. */
  rirMax: number;
}

/**
 * Valor depois de tocar em − ou +. A carga muda pelo incremento e não fica negativa;
 * reps de 1 em 1; RIR de 0 a 5. Campo vazio: reps começa no mínimo da faixa e RIR no
 * máximo do alvo; a carga não é inventada, então devolve "digitar" para abrir o teclado.
 */
export function passo(campo: Campo, valor: number | null, dir: 1 | -1, ctx: ContextoPasso): number | "digitar" {
  if (valor === null) {
    if (campo === "carga") return "digitar";
    return campo === "reps" ? ctx.repsMin : Math.min(RIR_MAXIMO, ctx.rirMax);
  }
  if (campo === "carga") return Math.max(0, arredondar(valor + dir * ctx.incremento));
  if (campo === "reps") return Math.max(0, valor + dir);
  return Math.min(RIR_MAXIMO, Math.max(0, valor + dir));
}

/**
 * Número digitado, aceitando vírgula. Reps e RIR são inteiros; o RIR vai de 0 a 5 e um
 * valor acima é recusado, não trocado por 5 (veja `avisoNumero`). null para vazio ou
 * inválido.
 */
export function lerNumero(texto: string, campo: Campo): number | null {
  const t = texto.trim().replace(",", ".");
  if (t === "" || !/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  if (campo === "carga") return arredondar(n);
  if (!Number.isInteger(n)) return null;
  return campo === "rir" && n > RIR_MAXIMO ? null : n;
}

/** Mensagem para um valor digitado que `lerNumero` recusou por estar fora da faixa. */
export function avisoNumero(texto: string, campo: Campo): string | null {
  if (campo !== "rir") return null;
  const t = texto.trim().replace(",", ".");
  return /^\d+$/.test(t) && Number(t) > RIR_MAXIMO ? `RIR vai de 0 a ${RIR_MAXIMO}` : null;
}

/** Rótulo da coluna de carga: "kg", "Assist. kg" ou "Extra kg". */
export function rotuloCarga(tipo: TipoCarga): string {
  return tipo === "assistida" ? "Assist. kg" : tipo === "corporal" ? "Extra kg" : "kg";
}

const nomeLado = (lado: Lado) => (lado === "E" ? "Esquerda" : "Direita");

/** Na tabela: "2" ou "1 · Esq.". */
export function rotuloLinha(l: Pick<Linha, "numero" | "lado">): string {
  return l.lado ? `${l.numero} · ${l.lado === "E" ? "Esq." : "Dir."}` : String(l.numero);
}

/** Acima dos campos: "Série 2 de 3" ou "Série 1 de 2 · Esquerda". */
export function rotuloAtiva(l: Pick<Linha, "numero" | "lado">, series: number): string {
  return `Série ${l.numero} de ${series}${l.lado ? ` · ${nomeLado(l.lado)}` : ""}`;
}

/** "Última: 60 kg × 9 · RIR 1", da mesma série e lado; "Sem registro anterior" sem ela. */
export function textoUltimaSerie(l: Pick<Linha, "ultima">, tipo: TipoCarga): string {
  const u = l.ultima;
  return u ? `Última: ${cargaComUnidade(u.carga, tipo)} × ${u.reps} · RIR ${u.rir}` : "Sem registro anterior";
}

/** Texto do botão principal. */
export function textoBotao(l: Linha): string {
  if (!completa(l.valores)) return "Preencha carga, reps e RIR";
  if (l.gravada) return "Salvar correção";
  return `Confirmar série ${l.numero}${l.lado ? `, ${nomeLado(l.lado).toLowerCase()}` : ""}`;
}

/** Valor de um campo na tela; vazio vira a dica da meta. */
export function textoValor(
  campo: Campo,
  v: Valores,
  tipo: TipoCarga,
  meta: Pick<ItemDoTreino["meta"], "repsMin" | "repsMax" | "rir">,
): { texto: string; dica: boolean } {
  const n = v[campo];
  if (n !== null) return { texto: campo === "carga" ? valorCarga(n, tipo) : String(n), dica: false };
  if (campo === "carga") return { texto: "carga", dica: true };
  if (campo === "reps") return { texto: `${meta.repsMin}–${meta.repsMax}`, dica: true };
  return { texto: `${meta.rir.min}–${meta.rir.max}`, dica: true };
}

/**
 * A sugestão na tela Registro: "Subir para 62,5 kg." com "Na última você fez 10, 10, 10
 * com 60 kg.". Na assistida, "Baixar a assistência para 20 kg."; na corporal, "Subir
 * para 2 kg de peso extra.".
 */
export function textoSugestaoRegistro(op: OpcaoDoItem): { titulo: string; detalhe: string } | null {
  const s = op.sugestao;
  if (!s || !op.ultima) return null;
  const para = formatarNumero(s.novaCarga);
  const de = formatarNumero(s.cargaAtual);
  const reps = listaReps(op.ultima.series, op.porLado);
  if (op.tipoCarga === "assistida") {
    return { titulo: `Baixar a assistência para ${para} kg.`, detalhe: `Na última você fez ${reps} com ${de} kg de assistência.` };
  }
  if (op.tipoCarga === "corporal") {
    return {
      titulo: `Subir para ${para} kg de peso extra.`,
      detalhe:
        s.cargaAtual === 0
          ? `Na última você fez ${reps} só com o peso do corpo.`
          : `Na última você fez ${reps} com ${de} kg de peso extra.`,
    };
  }
  return { titulo: `Subir para ${para} kg.`, detalhe: `Na última você fez ${reps} com ${de} kg.` };
}
