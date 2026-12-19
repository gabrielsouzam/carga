import {
  dataValida,
  diaDaSemana,
  type MusculosExercicio,
  NOME_MUSCULO,
  segundaDaSemana,
  seriesNoDeload,
  somarDias,
  vagasPlanejadas,
  volumePorMusculo,
} from "@carga/domain";
import type { LinhaExercicioMusculo, LinhaItemPlanejado, LinhaSerieVolume } from "./linhas";
import type { RespostaVolume } from "./tipos";

/**
 * Query `semana` do GET /volume: a segunda-feira da semana. Sem ela, a semana de hoje.
 * Semana futura é recusada; para trás não há limite.
 */
export function lerSemana(semana: string | undefined, hoje: string): { ok: true; inicio: string } | { ok: false; erro: string } {
  const atual = segundaDaSemana(hoje);
  if (semana === undefined) return { ok: true, inicio: atual };
  if (!dataValida(semana)) return { ok: false, erro: "semana deve ser uma data AAAA-MM-DD." };
  if (diaDaSemana(semana) !== 1) return { ok: false, erro: "semana deve ser uma segunda-feira." };
  if (semana > atual) return { ok: false, erro: "A semana não pode ser no futuro." };
  return { ok: true, inicio: semana };
}

/** Mapa exercício → músculos diretos e indiretos, a partir das linhas de exercicio_musculo. */
export function mapaMusculos(linhas: LinhaExercicioMusculo[]): Map<number, MusculosExercicio> {
  const mapa = new Map<number, MusculosExercicio>();
  for (const l of linhas) {
    const m = mapa.get(l.exercicioId) ?? { direto: [], indireto: [] };
    m[l.papel].push(l.musculo);
    mapa.set(l.exercicioId, m);
  }
  return mapa;
}

export function montarVolume(p: {
  inicio: string;
  inicioSemanaAtual: string;
  /** Séries das sessões da semana, abertas ou finalizadas. */
  series: LinhaSerieVolume[];
  itensPlanejados: LinhaItemPlanejado[];
  /** Mapeamento dos exercícios feitos e dos padrões do ciclo. */
  musculos: LinhaExercicioMusculo[];
  /** A semana é de deload: o planejado usa a meta reduzida. */
  deload: boolean;
}): RespostaVolume {
  const mapa = mapaMusculos(p.musculos);
  const feito = volumePorMusculo(p.series, mapa);
  const itens = p.deload ? p.itensPlanejados.map((i) => ({ ...i, series: seriesNoDeload(i.series) })) : p.itensPlanejados;
  const planejado = volumePorMusculo(vagasPlanejadas(itens), mapa);
  return {
    inicio: p.inicio,
    fim: somarDias(p.inicio, 6),
    inicioSemanaAtual: p.inicioSemanaAtual,
    deload: p.deload,
    musculos: feito.map((f, i) => ({
      musculo: f.musculo,
      nome: NOME_MUSCULO[f.musculo],
      feito: f.volume,
      planejado: planejado[i]!.volume,
    })),
  };
}
