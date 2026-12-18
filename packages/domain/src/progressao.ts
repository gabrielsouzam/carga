import { alvoRir } from "./ciclo";
import type {
  ExercicioProgressao,
  Lado,
  MetaItem,
  SerieRegistrada,
  SugestaoCarga,
  TipoCarga,
} from "./tipos";

function arredondar(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Carga que representa uma sessão, usada no histórico e no selo "carga subiu".
 * Para carga normal ou corporal é a menor carga entre as séries.
 * Para carga assistida é a maior assistência, porque mais ajuda é mais fácil.
 */
export function cargaDaSessao(series: SerieRegistrada[], tipoCarga: TipoCarga): number | null {
  if (series.length === 0) return null;
  const cargas = series.map((s) => s.carga);
  return tipoCarga === "assistida" ? Math.max(...cargas) : Math.min(...cargas);
}

/** true quando a sessão atual foi uma progressão em relação à anterior. */
export function houveProgressao(
  atual: SerieRegistrada[],
  anterior: SerieRegistrada[],
  tipoCarga: TipoCarga,
): boolean {
  const a = cargaDaSessao(atual, tipoCarga);
  const b = cargaDaSessao(anterior, tipoCarga);
  if (a === null || b === null) return false;
  return tipoCarga === "assistida" ? a < b : a > b;
}

/**
 * Dupla progressão. Sugere mudar a carga quando, na última sessão do exercício
 * (na mesma variação):
 * - todas as séries planejadas foram feitas (nos dois lados, se for por lado);
 * - todas usaram a mesma carga;
 * - todas chegaram ao topo da faixa de repetições;
 * - nenhuma terminou com RIR abaixo do mínimo do alvo.
 *
 * RIR acima do máximo não bloqueia: chegar ao topo da faixa com folga sobrando
 * é motivo a mais para subir. RIR abaixo do mínimo bloqueia, porque a série
 * foi mais dura do que o plano pede.
 *
 * @param meta Meta do item em que a última sessão foi feita (o `serie.item_id` dela), não a
 * do treino aberto agora. Um exercício que aparece em dois treinos com metas diferentes
 * (a mesa flexora tem 2 séries no Inferior A e 3 no Inferior B) é avaliado pelo que o
 * plano pedia na sessão avaliada: 2 de 2 séries no topo na segunda sugerem subir também
 * no sábado. O item pode ser de um ciclo anterior.
 * @param ultimaSessao Séries da última sessão finalizada do exercício. Uma sessão
 * em andamento não conta.
 * @param semana Semana do ciclo na data da última sessão, não a de hoje: a série é
 * avaliada com o RIR alvo que valia quando foi feita. Calcule com `semanaDoCiclo`,
 * usando a `data_inicio` do ciclo daquela sessão, que pode não ser o ciclo atual.
 */
export function sugerirCarga(
  meta: MetaItem,
  exercicio: ExercicioProgressao,
  ultimaSessao: SerieRegistrada[],
  semana: number,
): SugestaoCarga | null {
  const primeira = ultimaSessao[0];
  if (!primeira) return null;

  const lados: (Lado | null)[] = exercicio.porLado ? ["E", "D"] : [null];
  const completa = lados.every(
    (lado) => ultimaSessao.filter((s) => s.lado === lado).length >= meta.series,
  );
  if (!completa) return null;

  const cargaAtual = primeira.carga;
  if (!ultimaSessao.every((s) => s.carga === cargaAtual)) return null;

  const alvo = alvoRir(meta, semana);
  const bateuMeta = ultimaSessao.every((s) => s.reps >= meta.repsMax && s.rir >= alvo.min);
  if (!bateuMeta) return null;

  if (exercicio.tipoCarga === "assistida") {
    if (cargaAtual <= 0) return null;
    return {
      cargaAtual,
      novaCarga: arredondar(Math.max(0, cargaAtual - exercicio.incremento)),
      direcao: "descer",
    };
  }

  return {
    cargaAtual,
    novaCarga: arredondar(cargaAtual + exercicio.incremento),
    direcao: "subir",
  };
}
