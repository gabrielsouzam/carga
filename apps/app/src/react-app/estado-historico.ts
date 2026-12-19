import type { EntradaHistorico, ItemDoTreino } from "../worker/api/tipos";
import { ROTULO_DELOAD } from "./estado-deload";
import { rotuloLinha } from "./estado-registro";
import { valorCarga } from "./estado-treino";
import { dataCurtaSemana, formatarNumero } from "./formatar";

/*
 * Cálculos da tela Histórico. A API devolve todas as variações do item de uma vez; o
 * filtro é feito aqui.
 */

/** "todas" ou o exercicioId de uma variação. */
export type Filtro = number | "todas";

export const TEXTO_VAZIO = "Nenhuma sessão registrada ainda. As séries que você confirmar aparecem aqui.";

/** "Agachamento livre ou Agachamento no hack". */
export function nomeDoItem(item: ItemDoTreino): string {
  return item.opcoes.map((o) => o.nome).join(" ou ");
}

/** "Todas" e um chip por variação; null quando o item tem uma variação só. */
export function chipsHistorico(item: ItemDoTreino): { rotulo: string; filtro: Filtro }[] | null {
  if (item.opcoes.length < 2) return null;
  return [
    { rotulo: "Todas", filtro: "todas" },
    ...item.opcoes.map((o) => ({ rotulo: o.nomeCurto, filtro: o.exercicioId })),
  ];
}

/** Ao abrir, a variação escolhida no Registro; com uma variação só, "todas". */
export function filtroInicial(item: ItemDoTreino, exercicioId: number): Filtro {
  if (item.opcoes.length < 2) return "todas";
  return item.opcoes.some((o) => o.exercicioId === exercicioId) ? exercicioId : "todas";
}

export function filtrarHistorico(entradas: EntradaHistorico[], filtro: Filtro): EntradaHistorico[] {
  return filtro === "todas" ? entradas : entradas.filter((e) => e.exercicioId === filtro);
}

/** O nome curto da variação aparece em cada sessão só no filtro "Todas" de um item com variações. */
export function mostrarVariacao(item: ItemDoTreino, filtro: Filtro): boolean {
  return item.opcoes.length > 1 && filtro === "todas";
}

export const textoData = (e: Pick<EntradaHistorico, "data">) => dataCurtaSemana(e.data);

/**
 * Selo da sessão: "Em andamento" na aberta; "Deload" na sessão de semana de deload (que
 * nunca tem `subiu`); "Carga subiu, 60 → 62,5 kg" quando subiu
 * (na corporal, "Carga subiu, corpo → 2 kg"); na assistida, "Assistência caiu, 20 → 15 kg".
 */
export function seloHistorico(
  e: Pick<EntradaHistorico, "emAndamento" | "deload" | "subiu" | "carga" | "cargaAnterior" | "tipoCarga">,
): { texto: string; direcao: "subir" | "descer" | null } | null {
  if (e.emAndamento) return { texto: "Em andamento", direcao: null };
  if (e.deload) return { texto: ROTULO_DELOAD, direcao: null };
  if (!e.subiu) return null;
  const assistida = e.tipoCarga === "assistida";
  const titulo = assistida ? "Assistência caiu" : "Carga subiu";
  const de = e.cargaAnterior === null ? null : valorCarga(e.cargaAnterior, e.tipoCarga);
  const para = e.carga === null ? null : `${formatarNumero(e.carga)} kg`;
  const texto = de !== null && para !== null ? `${titulo}, ${de} → ${para}` : titulo;
  return { texto, direcao: assistida ? "descer" : "subir" };
}

/** Linhas da tabela de séries, com a formatação do Registro. */
export function linhasHistorico(e: Pick<EntradaHistorico, "series" | "tipoCarga">) {
  return e.series.map((s) => ({
    chave: `${s.numero}:${s.lado ?? "-"}`,
    rotulo: rotuloLinha(s),
    carga: valorCarga(s.carga, e.tipoCarga),
    reps: String(s.reps),
    rir: String(s.rir),
  }));
}
