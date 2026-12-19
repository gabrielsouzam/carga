import { type DadosAtividade, dataValida, ritmoSegPorKm, somarDias, validarAtividade } from "@carga/domain";
import type { LinhaAtividade } from "./linhas";
import { lerTextoObservacao } from "./observacao";
import type { AtividadeResposta } from "./tipos";

/** O que se grava de uma atividade: os dados do domain mais a observação. */
export type CamposAtividade = DadosAtividade & { observacao: string | null };
export type PatchAtividade = Partial<CamposAtividade>;

type Falha = { ok: false; erro: string };
type Lida = { ok: true; atividade: CamposAtividade } | Falha;

/** Dias do intervalo padrão do GET /atividades, contando hoje. */
export const DIAS_PADRAO = 30;
/** Maior intervalo aceito, contando as duas pontas. */
export const DIAS_MAXIMO = 366;

const diasEntre = (de: string, ate: string) =>
  Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);

/**
 * Query do GET /atividades. Sem nada, são os últimos 30 dias até hoje. Só com `de`, vai até
 * hoje; só com `ate`, volta 30 dias a partir dele.
 */
export function lerIntervalo(
  de: string | undefined,
  ate: string | undefined,
  hoje: string,
): { ok: true; de: string; ate: string } | Falha {
  if (de !== undefined && !dataValida(de)) return { ok: false, erro: "de deve ser uma data AAAA-MM-DD." };
  if (ate !== undefined && !dataValida(ate)) return { ok: false, erro: "ate deve ser uma data AAAA-MM-DD." };
  const fim = ate ?? hoje;
  const inicio = de ?? somarDias(fim, -(DIAS_PADRAO - 1));
  if (inicio > fim) return { ok: false, erro: "de não pode ser depois de ate." };
  if (diasEntre(inicio, fim) + 1 > DIAS_MAXIMO) {
    return { ok: false, erro: `O intervalo pode ter no máximo ${DIAS_MAXIMO} dias.` };
  }
  return { ok: true, de: inicio, ate: fim };
}

const CAMPOS = ["tipo", "data", "duracaoMin", "distanciaKm", "esforco", "observacao"] as const;

/** Confere o tipo JSON de cada campo presente. Os limites ficam com validarAtividade. */
function lerCampos(c: Record<string, unknown>): { ok: true; patch: PatchAtividade } | Falha {
  const patch: PatchAtividade = {};
  if ("tipo" in c) {
    if (typeof c.tipo !== "string") return { ok: false, erro: "O tipo deve ser corrida ou futebol." };
    patch.tipo = c.tipo as CamposAtividade["tipo"];
  }
  if ("data" in c) {
    if (typeof c.data !== "string") return { ok: false, erro: "Data inválida. Use AAAA-MM-DD." };
    patch.data = c.data;
  }
  if ("duracaoMin" in c) {
    if (typeof c.duracaoMin !== "number") return { ok: false, erro: "duracaoMin deve ser um número." };
    patch.duracaoMin = c.duracaoMin;
  }
  for (const campo of ["distanciaKm", "esforco"] as const) {
    if (!(campo in c)) continue;
    const v = c[campo];
    if (v !== null && typeof v !== "number") return { ok: false, erro: `${campo} deve ser um número ou nulo.` };
    patch[campo] = v;
  }
  if ("observacao" in c) {
    const obs = lerTextoObservacao(c.observacao);
    if (!obs.ok) return obs;
    patch.observacao = obs.observacao;
  }
  return { ok: true, patch };
}

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function validar(a: CamposAtividade, hoje: string): Lida {
  const erro = validarAtividade(a, hoje);
  return erro ? { ok: false, erro } : { ok: true, atividade: a };
}

/** Corpo do POST /atividades. Sem data, usa hoje; distância, esforço e observação são opcionais. */
export function lerAtividadeNova(corpo: unknown, hoje: string): Lida {
  if (!ehObjeto(corpo)) return { ok: false, erro: "Corpo da requisição inválido." };
  const lidos = lerCampos(corpo);
  if (!lidos.ok) return lidos;
  const p = lidos.patch;
  if (p.tipo === undefined) return { ok: false, erro: "O tipo deve ser corrida ou futebol." };
  if (p.duracaoMin === undefined) return { ok: false, erro: "duracaoMin deve ser um número." };
  return validar(
    {
      tipo: p.tipo,
      data: p.data ?? hoje,
      duracaoMin: p.duracaoMin,
      distanciaKm: p.distanciaKm ?? null,
      esforco: p.esforco ?? null,
      observacao: p.observacao ?? null,
    },
    hoje,
  );
}

/** Corpo do PATCH /atividades/:id: qualquer subconjunto dos campos, com ao menos um. */
export function lerPatchAtividade(corpo: unknown): { ok: true; patch: PatchAtividade } | Falha {
  if (!ehObjeto(corpo)) return { ok: false, erro: "Corpo da requisição inválido." };
  if (!CAMPOS.some((c) => c in corpo)) return { ok: false, erro: "Envie ao menos um campo para alterar." };
  return lerCampos(corpo);
}

/**
 * Aplica o patch sobre a atividade gravada e valida o resultado completo, não só os campos
 * enviados: trocar uma corrida com distância para futebol exige mandar `distanciaKm: null`.
 */
export function mesclarPatch(atual: LinhaAtividade, patch: PatchAtividade, hoje: string): Lida {
  const { tipo, data, duracaoMin, distanciaKm, esforco, observacao } = atual;
  return validar({ tipo, data, duracaoMin, distanciaKm, esforco, observacao, ...patch }, hoje);
}

export function montarAtividade(l: LinhaAtividade): AtividadeResposta {
  return {
    id: l.id,
    tipo: l.tipo,
    data: l.data,
    duracaoMin: l.duracaoMin,
    distanciaKm: l.distanciaKm,
    esforco: l.esforco,
    observacao: l.observacao,
    ritmoSegKm: l.tipo === "corrida" ? ritmoSegPorKm(l.duracaoMin, l.distanciaKm) : null,
  };
}
