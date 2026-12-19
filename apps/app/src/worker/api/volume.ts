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
import type { RespostaHistoricoVolume, RespostaVolume } from "./tipos";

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

export const MAX_SEMANAS_HISTORICO = 26;
export const SEMANAS_HISTORICO_PADRAO = 12;

/** Query `semanas` do GET /volume/historico: inteiro de 1 a 26; sem ela, 12. */
export function lerSemanas(texto: string | undefined): { ok: true; semanas: number } | { ok: false; erro: string } {
  if (texto === undefined) return { ok: true, semanas: SEMANAS_HISTORICO_PADRAO };
  const n = /^[1-9]\d*$/.test(texto) ? Number(texto) : NaN;
  if (!(n >= 1 && n <= MAX_SEMANAS_HISTORICO)) {
    return { ok: false, erro: `semanas deve ser um inteiro de 1 a ${MAX_SEMANAS_HISTORICO}.` };
  }
  return { ok: true, semanas: n };
}

/** Segunda-feira da primeira semana do histórico, contando a atual. */
export function inicioHistoricoVolume(hoje: string, semanas: number): string {
  return somarDias(segundaDaSemana(hoje), -7 * (semanas - 1));
}

/**
 * Volume das últimas `semanas` semanas (a atual entra, em andamento), da mais antiga para a
 * mais recente. Cada semana passa por montarVolume, com as séries pela data da sessão. O
 * planejado vem do ciclo atual e é null nas semanas anteriores à do início do ciclo.
 */
export function montarHistoricoVolume(p: {
  hoje: string;
  semanas: number;
  cicloInicio: string;
  series: LinhaSerieVolume[];
  itensPlanejados: LinhaItemPlanejado[];
  musculos: LinhaExercicioMusculo[];
  deloads: ReadonlySet<string>;
}): RespostaHistoricoVolume {
  const atual = segundaDaSemana(p.hoje);
  const inicioCiclo = segundaDaSemana(p.cicloInicio);
  const porSemana = new Map<string, LinhaSerieVolume[]>();
  for (const s of p.series) {
    const segunda = segundaDaSemana(s.data);
    porSemana.set(segunda, [...(porSemana.get(segunda) ?? []), s]);
  }
  const primeira = inicioHistoricoVolume(p.hoje, p.semanas);
  return {
    semanas: Array.from({ length: p.semanas }, (_, i) => {
      const inicio = somarDias(primeira, 7 * i);
      const v = montarVolume({
        inicio,
        inicioSemanaAtual: atual,
        series: porSemana.get(inicio) ?? [],
        itensPlanejados: p.itensPlanejados,
        musculos: p.musculos,
        deload: p.deloads.has(inicio),
      });
      const semPlanejado = inicio < inicioCiclo;
      return {
        inicio,
        fim: v.fim,
        deload: v.deload,
        emAndamento: inicio === atual,
        musculos: v.musculos.map((m) => ({ ...m, planejado: semPlanejado ? null : m.planejado })),
      };
    }),
  };
}
