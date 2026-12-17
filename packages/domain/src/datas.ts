/*
 * Datas do domínio são strings YYYY-MM-DD, sem fuso, para evitar erro de virada
 * de dia. Só dataLocal lida com fuso, ao converter um instante em data.
 */

export const FUSO_PADRAO = "America/Fortaleza";

/** Meia-noite UTC da data, em ms. Serve só para fazer conta com dias. */
export function paraDiaUtc(data: string): number {
  const [ano, mes, dia] = data.split("-").map(Number);
  if (!ano || !mes || !dia) throw new Error(`Data inválida: ${data}`);
  return Date.UTC(ano, mes - 1, dia);
}

/** Data (YYYY-MM-DD) de um instante no fuso do usuário. */
export function dataLocal(agora: Date, fuso = FUSO_PADRAO): string {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: fuso,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(agora);
  const parte = (tipo: "year" | "month" | "day") => partes.find((p) => p.type === tipo)!.value;
  return `${parte("year")}-${parte("month")}-${parte("day")}`;
}

/** Dia da semana de uma data YYYY-MM-DD: 0 = domingo ... 6 = sábado, como treino.dia_semana. */
export function diaDaSemana(data: string): number {
  return new Date(paraDiaUtc(data)).getUTCDay();
}
