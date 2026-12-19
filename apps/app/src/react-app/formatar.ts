import { type AtividadePlanejada, diaDaSemana, somarDias, type TipoCarga } from "@carga/domain";

/*
 * Formatação para a tela, em pt-BR. Datas chegam como YYYY-MM-DD (data local) e nunca
 * passam por new Date(), para não depender do fuso do aparelho.
 */

export const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"] as const;
export const DIAS_CURTOS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"] as const;
export const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

function partes(data: string) {
  const [, mes, dia] = data.split("-").map(Number);
  return { dia: dia!, mes: MESES[mes! - 1]! };
}

/** "Terça, 15 de dezembro". */
export function dataPorExtenso(data: string): string {
  const { dia, mes } = partes(data);
  return `${DIAS[diaDaSemana(data)]}, ${dia} de ${mes}`;
}

/** "Seg, 14 dez", para o histórico. */
export function dataCurtaSemana(data: string): string {
  const { dia, mes } = partes(data);
  const semana = DIAS_CURTOS[diaDaSemana(data)]!;
  return `${semana[0]!.toUpperCase()}${semana.slice(1)}, ${dia} ${mes.slice(0, 3)}`;
}

/** "3 de dez". */
function dataCurta(data: string): string {
  const { dia, mes } = partes(data);
  return `${dia} de ${mes.slice(0, 3)}`;
}

/** Número com vírgula decimal, sem zeros sobrando: 62,5. */
export function formatarNumero(n: number): string {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 2, useGrouping: false });
}

/** "62,5 kg"; na carga corporal, "corpo" ou "corpo + 5 kg"; na assistida, "assist. 20 kg". */
export function formatarCarga(carga: number, tipo: TipoCarga): string {
  const kg = `${formatarNumero(carga)} kg`;
  if (tipo === "corporal") return carga === 0 ? "corpo" : `corpo + ${kg}`;
  if (tipo === "assistida") return `assist. ${kg}`;
  return kg;
}

/** "Inferior A" → "Inf A", para a faixa dos dias da semana. */
export function rotuloCurtoTreino(nome: string): string {
  const [primeira, ...resto] = nome.split(" ");
  if (!primeira || resto.length === 0) return nome;
  return [primeira.slice(0, 3), ...resto].join(" ");
}

function diasEntre(data: string, hoje: string): number {
  let dias = 0;
  for (let d = data; d < hoje && dias < 8; d = somarDias(d, 1)) dias++;
  return dias;
}

/** Complemento do aviso de sessão aberta: null hoje, "de ontem", "de segunda", "de 3 de dez". */
export function rotuloDiaSessao(data: string, hoje: string): string | null {
  const dias = diasEntre(data, hoje);
  if (dias === 0) return null;
  if (dias === 1) return "de ontem";
  if (dias < 7) return `de ${DIAS[diaDaSemana(data)]!.toLowerCase()}`;
  return `de ${dataCurta(data)}`;
}

/** Para a lista de treinos: "feito hoje", "feito ontem", "feito sábado", "feito em 30 de nov". */
export function quandoFoiFeito(data: string | null, hoje: string): string {
  if (data === null) return "ainda não feito";
  const dias = diasEntre(data, hoje);
  if (dias === 0) return "feito hoje";
  if (dias === 1) return "feito ontem";
  if (dias < 7) return `feito ${DIAS[diaDaSemana(data)]!.toLowerCase()}`;
  return `feito em ${dataCurta(data)}`;
}

/** "Corrida", "Futebol", "Folga". */
export const NOME_ATIVIDADE: Record<AtividadePlanejada, string> = {
  corrida: "Corrida",
  futebol: "Futebol",
  descanso: "Folga",
};

/** "5,2 km". */
export function formatarDistancia(km: number): string {
  return `${formatarNumero(km)} km`;
}

/** "28 min", "1 h", "1 h 05 min". */
export function formatarDuracao(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const resto = min % 60;
  return resto === 0 ? `${h} h` : `${h} h ${String(resto).padStart(2, "0")} min`;
}

/** Segundos por km como "5:23/km". */
export function formatarRitmo(segPorKm: number): string {
  const min = Math.floor(segPorKm / 60);
  return `${min}:${String(segPorKm % 60).padStart(2, "0")}/km`;
}

/** "1 série", "3 séries". */
export function textoSeries(n: number): string {
  return n === 1 ? "1 série" : `${n} séries`;
}
