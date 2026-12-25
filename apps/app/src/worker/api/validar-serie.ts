import type { Lado } from "@carga/domain";
import type { LinhaItem, LinhaOpcao, LinhaSerie, LinhaSessao } from "./linhas";

export interface EntradaSerie {
  itemId: number;
  exercicioId: number;
  numero: number;
  lado: Lado | null;
  carga: number;
  reps: number;
  rir: number;
}

export type Recusa = { status: 400 | 409; erro: string };

const inteiroPositivo = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;
const inteiroNaoNegativo = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

/** Checa a forma do corpo do PUT. Não consulta nada. */
export function lerEntradaSerie(corpo: unknown): { ok: true; entrada: EntradaSerie } | { ok: false; erro: string } {
  if (typeof corpo !== "object" || corpo === null) return { ok: false, erro: "Corpo da requisição inválido." };
  const c = corpo as Record<string, unknown>;

  for (const campo of ["itemId", "exercicioId", "numero"] as const) {
    if (!inteiroPositivo(c[campo])) return { ok: false, erro: `${campo} deve ser um inteiro maior que 0.` };
  }
  const lado = c.lado ?? null;
  if (lado !== null && lado !== "E" && lado !== "D") return { ok: false, erro: "lado deve ser E, D ou nulo." };
  if (typeof c.carga !== "number" || !Number.isFinite(c.carga)) return { ok: false, erro: "carga deve ser um número." };
  if (c.carga < 0) return { ok: false, erro: "A carga não pode ser negativa." };
  if (!inteiroNaoNegativo(c.reps)) return { ok: false, erro: "As repetições devem ser um inteiro maior ou igual a 0." };
  if (!inteiroNaoNegativo(c.rir)) return { ok: false, erro: "O RIR deve ser um inteiro maior ou igual a 0." };

  return {
    ok: true,
    entrada: {
      itemId: c.itemId as number,
      exercicioId: c.exercicioId as number,
      numero: c.numero as number,
      lado,
      carga: c.carga,
      reps: c.reps,
      rir: c.rir,
    },
  };
}

/**
 * Regras da série contra o que está no banco. Devolve null quando pode gravar.
 * `opcoes` são as opções do item e as alternativas do mesmo grupo (alternativasDosItens).
 * `exerciciosExtras` são os exercícios dos extras da sessão, sem o do próprio item.
 * `seriesDoItem` são as séries já registradas deste item nesta sessão.
 */
export function validarSerie(
  entrada: EntradaSerie,
  ctx: { sessao: LinhaSessao; item: LinhaItem | null; opcoes: LinhaOpcao[]; seriesDoItem: LinhaSerie[]; exerciciosExtras?: number[] },
): Recusa | null {
  if (ctx.sessao.finalizadaEm !== null) return { status: 400, erro: "A sessão já foi finalizada." };
  const { item } = ctx;
  if (!item || item.treinoId !== ctx.sessao.treinoId) {
    return { status: 400, erro: "O item não é do treino desta sessão." };
  }
  const opcao = ctx.opcoes.find((o) => o.itemId === item.id && o.exercicioId === entrada.exercicioId);
  if (!opcao) return { status: 400, erro: "O exercício não é do mesmo grupo deste item." };
  if (ctx.exerciciosExtras?.includes(entrada.exercicioId)) {
    return { status: 409, erro: "Este exercício já é um extra deste treino. Registre as séries nele." };
  }
  if (entrada.numero > item.series) {
    return { status: 400, erro: `O número da série deve ser de 1 a ${item.series}.` };
  }
  if (opcao.porLado && entrada.lado === null) {
    return { status: 400, erro: "Este exercício é por lado: informe o lado (E ou D)." };
  }
  if (!opcao.porLado && entrada.lado !== null) {
    return { status: 400, erro: "Este exercício não é por lado: o lado deve ser nulo." };
  }
  // Uma sessão não mistura variações no mesmo item. A própria vaga não conta: corrigi-la
  // é sobrescrever.
  const outraVariacao = ctx.seriesDoItem.some(
    (s) =>
      s.itemId === item.id &&
      s.exercicioId !== entrada.exercicioId &&
      !(s.numero === entrada.numero && s.lado === entrada.lado),
  );
  if (outraVariacao) {
    return { status: 409, erro: "Este item já tem séries com outra variação nesta sessão." };
  }
  return null;
}
