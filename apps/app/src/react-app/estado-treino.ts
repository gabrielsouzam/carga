import { type Lado, MUSCULOS, NOME_MUSCULO, seriesPlanejadas } from "@carga/domain";
import type { ExtraDisponivel, ItemDoTreino, OpcaoDoItem, RespostaTreino, SerieFeita, SerieGravada } from "../worker/api/tipos";
import { formatarNumero } from "./formatar";

/*
 * Cálculos da tela Treino (e textos que o Registro também usa). Funções puras: os
 * componentes só desenham o que sai daqui.
 */

/** Variação escolhida na tela, por item (itemId → exercicioId). */
export type Escolhas = Record<number, number>;

/** "3 min", "2 a 3 min", "1,5 min". */
export function textoDescanso({ minSeg, maxSeg }: { minSeg: number; maxSeg: number }): string {
  const min = formatarNumero(minSeg / 60);
  return minSeg === maxSeg ? `${min} min` : `${min} a ${formatarNumero(maxSeg / 60)} min`;
}

/** "3 × 6 a 10 · RIR 1 a 2 · 3 min". O RIR é o alvo de hoje. */
export function textoMeta(meta: ItemDoTreino["meta"]): string {
  return `${meta.series} × ${meta.repsMin} a ${meta.repsMax} · RIR ${meta.rir.min} a ${meta.rir.max} · ${textoDescanso(meta.descanso)}`;
}

/**
 * Variação do item nesta sessão: a que já tem séries registradas (uma sessão não mistura
 * variações no mesmo item), senão a escolhida na tela, senão a padrão. Pode ser uma
 * alternativa do mesmo grupo (troca de exercício).
 */
export function variacaoDoItem(item: ItemDoTreino, seriesSessao: SerieGravada[], escolhida?: number): OpcaoDoItem {
  const registrada = seriesSessao.find((s) => s.itemId === item.id);
  const porId = (id: number | undefined) =>
    item.opcoes.find((o) => o.exercicioId === id) ?? item.alternativas.find((o) => o.exercicioId === id);
  return porId(registrada?.exercicioId) ?? porId(escolhida) ?? item.opcoes.find((o) => o.padrao) ?? item.opcoes[0]!;
}

/** O exercício é uma alternativa do mesmo grupo, não uma variação do plano. */
export const ehAlternativa = (item: ItemDoTreino, exercicioId: number) =>
  !item.opcoes.some((o) => o.exercicioId === exercicioId) && item.alternativas.some((o) => o.exercicioId === exercicioId);

/** Chips de variação no Registro: as opções do item e, no fim, a alternativa em uso. */
export function chipsVariacao(item: ItemDoTreino, op: OpcaoDoItem): OpcaoDoItem[] {
  return ehAlternativa(item, op.exercicioId) ? [...item.opcoes, op] : item.opcoes;
}

/**
 * O item como o Histórico o vê: com a alternativa em uso entre as opções, para a busca e
 * os filtros incluírem o exercício trocado.
 */
export function itemParaHistorico(item: ItemDoTreino, exercicioId: number): ItemDoTreino {
  const alternativa = ehAlternativa(item, exercicioId) && item.alternativas.find((o) => o.exercicioId === exercicioId);
  return alternativa ? { ...item, opcoes: [...item.opcoes, alternativa] } : item;
}

/** Os exercícios da folha "Adicionar exercício", por músculo na ordem de MUSCULOS e por nome. */
export function gruposExtras(extras: ExtraDisponivel[]): { nome: string; exercicios: ExtraDisponivel[] }[] {
  return [...MUSCULOS, null]
    .map((m) => ({
      nome: m ? NOME_MUSCULO[m] : "Outros",
      exercicios: extras.filter((e) => e.musculo === m).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    }))
    .filter((g) => g.exercicios.length > 0);
}

/** Um extra sai do treino só enquanto não tem séries. */
export function podeRemover(item: ItemDoTreino, seriesSessao: SerieGravada[]): boolean {
  return item.extra && !seriesSessao.some((s) => s.itemId === item.id);
}

/** A troca de variação fica bloqueada quando o item já tem séries nesta sessão. */
export function trocaBloqueada(item: ItemDoTreino, seriesSessao: SerieGravada[]): boolean {
  return seriesSessao.some((s) => s.itemId === item.id);
}

/** "62,5 kg, antes 60 kg" ou "Assistência 20 kg, antes 25 kg". null sem sugestão. */
export function textoSugestaoLista(op: OpcaoDoItem): string | null {
  const s = op.sugestao;
  if (!s) return null;
  const texto = `${formatarNumero(s.novaCarga)} kg, antes ${formatarNumero(s.cargaAtual)} kg`;
  return op.tipoCarga === "assistida" ? `Assistência ${texto}` : texto;
}

/** Carga para os números da tela: "62,5"; corporal 0 vira "corpo". */
export function valorCarga(carga: number, tipo: OpcaoDoItem["tipoCarga"]): string {
  return tipo === "corporal" && carga === 0 ? "corpo" : formatarNumero(carga);
}

/** Carga com unidade: "60 kg"; corporal 0 vira "corpo". */
export function cargaComUnidade(carga: number, tipo: OpcaoDoItem["tipoCarga"]): string {
  return tipo === "corporal" && carga === 0 ? "corpo" : `${formatarNumero(carga)} kg`;
}

const repsDoLado = (series: SerieFeita[], lado: Lado | null) =>
  series
    .filter((s) => s.lado === lado)
    .map((s) => s.reps)
    .join(", ");

/** "10, 9, 8" ou, por lado, "12, 11 esq. · 12, 10 dir.". */
export function listaReps(series: SerieFeita[], porLado: boolean): string {
  return porLado ? `${repsDoLado(series, "E")} esq. · ${repsDoLado(series, "D")} dir.` : repsDoLado(series, null);
}

/**
 * "Última: 60 kg × 10, 9, 8", "Última: 12 kg × 12, 11 esq. · 12, 10 dir.",
 * "Última: assistência 25 kg × 10, 10, 9" ou "Primeira vez, sem histórico".
 * Com cargas diferentes entre as séries: "Última: 60 × 10, 62,5 × 9".
 */
export function textoUltima(op: OpcaoDoItem): string {
  const series = op.ultima?.series ?? [];
  const primeira = series[0];
  if (!primeira) return "Primeira vez, sem histórico";
  const pre = op.tipoCarga === "assistida" ? "assistência " : "";
  if (!series.every((s) => s.carga === primeira.carga)) {
    return `Última: ${pre}${series.map((s) => `${valorCarga(s.carga, op.tipoCarga)} × ${s.reps}`).join(", ")}`;
  }
  return `Última: ${pre}${cargaComUnidade(primeira.carga, op.tipoCarga)} × ${listaReps(series, op.porLado)}`;
}

/** Vagas (número e lado) registradas de um item, sem repetir. */
function vagasRegistradas(itemId: number, series: SerieGravada[]): Set<string> {
  return new Set(series.filter((s) => s.itemId === itemId).map((s) => `${s.numero}:${s.lado ?? "-"}`));
}

/**
 * Progresso do item, como "2/3". Num exercício por lado, uma série conta quando os dois
 * lados estão registrados.
 */
export function progressoItem(
  item: ItemDoTreino,
  op: OpcaoDoItem,
  seriesSessao: SerieGravada[],
): { feitas: number; total: number; completo: boolean } {
  const vagas = vagasRegistradas(item.id, seriesSessao);
  const lados = op.porLado ? ["E", "D"] : ["-"];
  let feitas = 0;
  for (let n = 1; n <= item.meta.series; n++) if (lados.every((l) => vagas.has(`${n}:${l}`))) feitas++;
  return { feitas, total: item.meta.series, completo: feitas === item.meta.series };
}

/**
 * Séries registradas e planejadas na sessão, contando os dois lados nos exercícios por
 * lado: "N de M séries registradas".
 */
export function resumoSessao(treino: RespostaTreino, escolhas: Escolhas): { registradas: number; planejadas: number } {
  const series = treino.sessaoAberta?.series ?? [];
  let registradas = 0;
  let planejadas = 0;
  for (const item of treino.itens) {
    const op = variacaoDoItem(item, series, escolhas[item.id]);
    const lados = op.porLado ? ["E", "D"] : ["-"];
    const vagas = vagasRegistradas(item.id, series);
    planejadas += seriesPlanejadas(item.meta.series, op.porLado);
    for (let n = 1; n <= item.meta.series; n++) for (const l of lados) if (vagas.has(`${n}:${l}`)) registradas++;
  }
  return { registradas, planejadas };
}

/** "Faltam 3 séries. Finalizar mesmo assim?" */
export function textoFaltam(faltam: number): string {
  return faltam === 1 ? "Falta 1 série. Finalizar mesmo assim?" : `Faltam ${faltam} séries. Finalizar mesmo assim?`;
}

/** Treino com a série gravada pelo servidor (nova ou corrigida). */
export function comSerie(treino: RespostaTreino, gravada: SerieGravada): RespostaTreino {
  const aberta = treino.sessaoAberta;
  if (!aberta) return treino;
  const mesmaVaga = (s: SerieGravada) =>
    s.id === gravada.id || (s.itemId === gravada.itemId && s.numero === gravada.numero && s.lado === gravada.lado);
  return { ...treino, sessaoAberta: { ...aberta, series: [...aberta.series.filter((s) => !mesmaVaga(s)), gravada] } };
}

/** Treino sem a série apagada. */
export function semSerie(treino: RespostaTreino, serieId: number): RespostaTreino {
  const aberta = treino.sessaoAberta;
  if (!aberta) return treino;
  return { ...treino, sessaoAberta: { ...aberta, series: aberta.series.filter((s) => s.id !== serieId) } };
}

/** Observação como o servidor grava: aparada, e vazia vira null. */
export function normalizarObservacao(texto: string): string | null {
  const t = texto.trim();
  return t === "" ? null : t;
}

/** true quando o texto do campo, normalizado, é diferente do que está gravado. */
export function observacaoMudou(salva: string | null, texto: string): boolean {
  return normalizarObservacao(texto) !== salva;
}

/** A resposta do treino com a observação gravada na sessão (aberta ou finalizada hoje). */
export function comObservacao(treino: RespostaTreino, sessaoId: number, observacao: string | null): RespostaTreino {
  const { sessaoAberta: a, finalizadaHoje: f } = treino;
  return {
    ...treino,
    sessaoAberta: a?.id === sessaoId ? { ...a, observacao } : a,
    finalizadaHoje: f?.id === sessaoId ? { ...f, observacao } : f,
  };
}
