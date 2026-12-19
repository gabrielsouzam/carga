import { type AtividadePlanejada, ESFORCO_MAXIMO, type TipoAtividade, atividadePlanejada, diaDaSemana, somarDias } from "@carga/domain";
import type { AtividadeResposta, RespostaHoje } from "../worker/api/tipos";
import { type PontoGrafico, dataEixo, formatarMinSeg } from "./estado-grafico";
import { NOME_ATIVIDADE, dataCurtaSemana, formatarDistancia, formatarDuracao, formatarNumero, formatarRitmo } from "./formatar";

/*
 * Cálculos das telas de corrida e futebol: o dia planejado na tela Hoje, a faixa da
 * semana, os textos da lista e o formulário.
 */

export const TEXTO_VAZIO_ATIVIDADES = "Nenhuma corrida ou futebol registrado nos últimos 30 dias.";

/** "Corrida · 5,2 km · 28 min · 5:23/km", para a tela Hoje. */
export function resumoAtividade(a: AtividadeResposta): string {
  const partes = [NOME_ATIVIDADE[a.tipo]];
  if (a.distanciaKm !== null) partes.push(formatarDistancia(a.distanciaKm));
  partes.push(formatarDuracao(a.duracaoMin));
  if (a.ritmoSegKm !== null) partes.push(formatarRitmo(a.ritmoSegKm));
  return partes.join(" · ");
}

/** Linha da lista: "Qua, 16 dez" e "Corrida · 28 min · 5,2 km · 5:23/km". */
export function linhaListaAtividade(a: AtividadeResposta): { data: string; texto: string } {
  const partes = [NOME_ATIVIDADE[a.tipo], formatarDuracao(a.duracaoMin)];
  if (a.distanciaKm !== null) partes.push(formatarDistancia(a.distanciaKm));
  if (a.ritmoSegKm !== null) partes.push(formatarRitmo(a.ritmoSegKm));
  return { data: dataCurtaSemana(a.data), texto: partes.join(" · ") };
}

export interface MarcaDia {
  /** O que o plano previa para o dia foi feito: a marca de feito. */
  feito: boolean;
  /** Houve atividade fora do que estava planejado para o dia: um ponto discreto. */
  extra: boolean;
}

/**
 * Marca de um dia da faixa da semana. Num dia de treino, feito é o treino planejado para
 * aquele dia da semana finalizado naquela data; na quarta, corrida; na quinta, futebol; o
 * domingo de descanso nunca fica feito. Qualquer outra coisa registrada no dia (outro treino,
 * musculação num dia sem treino, atividade de outro tipo) vira extra.
 */
export function marcaDia(
  data: string,
  dados: Pick<RespostaHoje, "treinos" | "feitosNaSemana" | "atividadesDaSemana">,
): MarcaDia {
  const dia = diaDaSemana(data);
  const planejada = atividadePlanejada(dia);
  const treinosNoDia = dados.feitosNaSemana.filter((f) => f.data === data).map((f) => f.treinoId);
  const atividades = dados.atividadesDaSemana.filter((a) => a.data === data);
  if (planejada === null) {
    const doDia = dados.treinos.find((t) => t.diaSemana === dia)?.id;
    return {
      feito: treinosNoDia.some((id) => id === doDia),
      extra: treinosNoDia.some((id) => id !== doDia) || atividades.length > 0,
    };
  }
  const noPlano = atividades.some((a) => a.tipo === planejada);
  const fora = treinosNoDia.length > 0 || atividades.some((a) => a.tipo !== planejada);
  return { feito: noPlano, extra: fora };
}

/** Rótulo de um dia sem musculação na faixa: "Corrida", "Futebol", "Folga". */
export function rotuloDiaSemTreino(data: string): string | null {
  const planejada = atividadePlanejada(diaDaSemana(data));
  return planejada ? NOME_ATIVIDADE[planejada] : null;
}

export interface DiaSemMusculacao {
  planejada: AtividadePlanejada;
  /** A atividade do tipo planejado registrada hoje (a mais recente), se houver. */
  registrada: AtividadeResposta | null;
}

/** O que a tela Hoje mostra num dia sem musculação. null em dia de musculação. */
export function diaSemMusculacao(dados: Pick<RespostaHoje, "data" | "atividadesDaSemana">): DiaSemMusculacao | null {
  const planejada = atividadePlanejada(diaDaSemana(dados.data));
  if (planejada === null) return null;
  // A API devolve da mais recente para a mais antiga.
  const registrada = dados.atividadesDaSemana.find((a) => a.data === dados.data && a.tipo === planejada) ?? null;
  return { planejada, registrada };
}

/** "Dia de corrida", "Dia de futebol". */
export function tituloDia(tipo: TipoAtividade): string {
  return `Dia de ${NOME_ATIVIDADE[tipo].toLowerCase()}`;
}

/** "Registrar corrida", "Registrar futebol". */
export function rotuloRegistrar(tipo: TipoAtividade): string {
  return `Registrar ${NOME_ATIVIDADE[tipo].toLowerCase()}`;
}

/* Formulário. */

export interface Rascunho {
  tipo: TipoAtividade;
  data: string;
  /** Como digitado. */
  duracao: string;
  distancia: string;
  esforco: number | null;
  observacao: string;
}

/** Campos do corpo do POST; o PATCH manda só os que mudaram. */
export interface CorpoAtividade {
  tipo: TipoAtividade;
  data: string;
  duracaoMin: number;
  distanciaKm: number | null;
  esforco: number | null;
  observacao: string | null;
}

/** Rascunho novo (data de hoje) ou da atividade em edição. */
export function rascunhoInicial(p: { hoje: string; tipo?: TipoAtividade; atividade?: AtividadeResposta }): Rascunho {
  const a = p.atividade;
  if (a) {
    return {
      tipo: a.tipo,
      data: a.data,
      duracao: String(a.duracaoMin),
      distancia: a.distanciaKm === null ? "" : formatarNumero(a.distanciaKm),
      esforco: a.esforco,
      observacao: a.observacao ?? "",
    };
  }
  return { tipo: p.tipo ?? "corrida", data: p.hoje, duracao: "", distancia: "", esforco: null, observacao: "" };
}

/** Texto com vírgula ou ponto decimal. Vazio é null; texto que não é número é NaN. */
export function lerDecimal(texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  if (t === "") return null;
  return /^\d+(\.\d+)?$/.test(t) || /^\.\d+$/.test(t) ? Number(t) : Number.NaN;
}

/**
 * Converte o rascunho no corpo da API. Só confere o que é da digitação (número legível,
 * duração inteira); as regras (limites, data futura, distância no futebol) são da API,
 * que responde 400 com a mensagem.
 */
export function corpoDoRascunho(r: Rascunho): { ok: true; corpo: CorpoAtividade } | { ok: false; erro: string } {
  const duracao = lerDecimal(r.duracao);
  if (duracao === null) return { ok: false, erro: "Informe a duração em minutos." };
  if (Number.isNaN(duracao)) return { ok: false, erro: "Duração inválida. Use só números, como 45." };
  if (!Number.isInteger(duracao)) return { ok: false, erro: "A duração é em minutos inteiros." };
  let distanciaKm: number | null = null;
  if (r.tipo === "corrida") {
    distanciaKm = lerDecimal(r.distancia);
    if (Number.isNaN(distanciaKm)) return { ok: false, erro: "Distância inválida. Use números, como 5,2." };
  }
  const observacao = r.observacao.trim();
  return {
    ok: true,
    corpo: {
      tipo: r.tipo,
      data: r.data,
      duracaoMin: duracao,
      distanciaKm,
      esforco: r.esforco,
      observacao: observacao === "" ? null : observacao,
    },
  };
}

/**
 * Só os campos que mudaram em relação à atividade gravada. Ao trocar para futebol, manda
 * a distância nula, que a API exige. Objeto vazio: nada mudou.
 */
export function corpoDoPatch(original: AtividadeResposta, novo: CorpoAtividade): Partial<CorpoAtividade> {
  const patch: Partial<CorpoAtividade> = {};
  for (const campo of ["tipo", "data", "duracaoMin", "distanciaKm", "esforco", "observacao"] as const) {
    if (novo[campo] !== original[campo]) (patch as Record<string, unknown>)[campo] = novo[campo];
  }
  if (patch.tipo === "futebol") patch.distanciaKm = null;
  return patch;
}

/** − e + do esforço: vazio começa em 5; fica entre 0 e 10. */
export function passoEsforco(valor: number | null, dir: 1 | -1): number {
  if (valor === null) return 5;
  return Math.min(ESFORCO_MAXIMO, Math.max(0, valor + dir));
}

/* Gráfico de ritmo e lista da tela Atividades. */

/** Dias do gráfico de ritmo: 366 contando hoje, o maior intervalo da rota. */
export const DIAS_GRAFICO_RITMO = 366;
export const DIAS_LISTA_ATIVIDADES = 30;

/** A lista mostra os últimos 30 dias até hoje (a tela pede 12 meses, para o gráfico). */
export function ultimos30Dias(atividades: AtividadeResposta[], hoje: string): AtividadeResposta[] {
  const de = somarDias(hoje, -(DIAS_LISTA_ATIVIDADES - 1));
  return atividades.filter((a) => a.data >= de && a.data <= hoje);
}

/** Um ponto por corrida com distância: o ritmo em segundos por km, da mais antiga para a mais recente. */
export function graficoRitmo(atividades: AtividadeResposta[]): PontoGrafico[] {
  return atividades
    .filter((a) => a.tipo === "corrida" && a.ritmoSegKm !== null && a.distanciaKm !== null)
    .reverse()
    .map((a) => ({
      x: a.data,
      y: a.ritmoSegKm!,
      texto: `${dataEixo(a.data)} · ${formatarMinSeg(a.ritmoSegKm!)} /km · ${formatarDistancia(a.distanciaKm!)}`,
    }));
}
