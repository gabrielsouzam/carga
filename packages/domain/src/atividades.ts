/*
 * Atividades fora da musculação (corrida e futebol). São lançadas depois, com data editável,
 * e não entram em nenhuma regra de progressão nem na "última sessão" de exercício.
 */

export const TIPOS_ATIVIDADE = ["corrida", "futebol"] as const;
export type TipoAtividade = (typeof TIPOS_ATIVIDADE)[number];

/** O que o plano prevê num dia sem musculação. */
export type AtividadePlanejada = TipoAtividade | "descanso";

export interface DadosAtividade {
  tipo: TipoAtividade;
  /** YYYY-MM-DD no fuso do usuário. */
  data: string;
  duracaoMin: number;
  /** Só na corrida, e opcional nela. */
  distanciaKm: number | null;
  /** Esforço percebido, de 0 a 10. */
  esforco: number | null;
}

export const DURACAO_MAXIMA_MIN = 600;
export const DISTANCIA_MAXIMA_KM = 100;
export const ESFORCO_MAXIMO = 10;

/** YYYY-MM-DD de uma data que existe no calendário (recusa 2026-02-30). */
export function dataValida(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

const inteiroEntre = (v: number, min: number, max: number) => Number.isInteger(v) && v >= min && v <= max;

/**
 * Valida a atividade completa. `hoje` é a data local do usuário (dataLocal). Devolve a
 * primeira mensagem de erro, em português, ou null se a atividade pode ser gravada.
 */
export function validarAtividade(a: DadosAtividade, hoje: string): string | null {
  if (!(TIPOS_ATIVIDADE as readonly string[]).includes(a.tipo)) return "O tipo deve ser corrida ou futebol.";
  if (typeof a.data !== "string" || !dataValida(a.data)) return "Data inválida. Use AAAA-MM-DD.";
  if (a.data > hoje) return "A data não pode ser no futuro.";
  if (!inteiroEntre(a.duracaoMin, 1, DURACAO_MAXIMA_MIN)) {
    return `A duração deve ser um número inteiro de 1 a ${DURACAO_MAXIMA_MIN} minutos.`;
  }
  if (a.distanciaKm !== null) {
    if (a.tipo === "futebol") return "O futebol não tem distância.";
    if (!Number.isFinite(a.distanciaKm) || a.distanciaKm <= 0 || a.distanciaKm > DISTANCIA_MAXIMA_KM) {
      return `A distância deve ser maior que 0 e no máximo ${DISTANCIA_MAXIMA_KM} km.`;
    }
  }
  if (a.esforco !== null && !inteiroEntre(a.esforco, 0, ESFORCO_MAXIMO)) {
    return `O esforço deve ser um número inteiro de 0 a ${ESFORCO_MAXIMO}.`;
  }
  return null;
}

/** Ritmo da corrida em segundos por km, arredondado. Sem distância, não há ritmo. */
export function ritmoSegPorKm(duracaoMin: number, distanciaKm: number | null): number | null {
  if (distanciaKm === null || !(distanciaKm > 0)) return null;
  return Math.round((duracaoMin * 60) / distanciaKm);
}

/**
 * O que o plano prevê para o dia da semana (0 = domingo ... 6 = sábado): quarta é corrida,
 * quinta é futebol e domingo é descanso. null é dia de musculação.
 */
export function atividadePlanejada(diaSemana: number): AtividadePlanejada | null {
  if (diaSemana === 3) return "corrida";
  if (diaSemana === 4) return "futebol";
  if (diaSemana === 0) return "descanso";
  return null;
}
