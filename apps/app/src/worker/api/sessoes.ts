import { seriesNoDeload, seriesQueFaltam } from "@carga/domain";
import type { LinhaItem, LinhaOpcao, LinhaSerie, LinhaSessaoAberta } from "./linhas";

export type DecisaoAbertura =
  | { tipo: "nova" }
  | { tipo: "reaproveitar"; sessao: LinhaSessaoAberta }
  | { tipo: "conflito"; sessao: LinhaSessaoAberta };

/**
 * O que fazer ao pedir para abrir uma sessão do treino hoje. A sessão aberta só é
 * reaproveitada se for do mesmo treino e de hoje. Nada é finalizado nem apagado aqui.
 */
export function decidirAbertura(
  aberta: LinhaSessaoAberta | null,
  treinoId: number,
  hoje: string,
): DecisaoAbertura {
  if (!aberta) return { tipo: "nova" };
  if (aberta.treinoId === treinoId && aberta.data === hoje) return { tipo: "reaproveitar", sessao: aberta };
  return { tipo: "conflito", sessao: aberta };
}

/** true quando o erro veio do índice sessao_aberta_unq (já existe uma sessão aberta). */
export function ehConflitoSessaoAberta(erro: unknown): boolean {
  for (let e: unknown = erro; e instanceof Error; e = e.cause) {
    if (/UNIQUE constraint failed: (sessao\.usuario_id|index 'sessao_aberta_unq')/.test(e.message)) return true;
  }
  return false;
}

/**
 * Séries planejadas que faltam na sessão. Um item é por lado conforme a variação
 * registrada nele (opção ou alternativa do mesmo grupo: passe as duas em `opcoes`); sem
 * registro, conforme a opção padrão. Numa sessão de semana de deload,
 * conta a meta reduzida (metade das séries, arredondando para cima).
 */
export function faltamNaSessao(itens: LinhaItem[], opcoes: LinhaOpcao[], series: LinhaSerie[], deload: boolean): number {
  return seriesQueFaltam(
    itens.map((item) => {
      const registradas = series.filter((s) => s.itemId === item.id);
      const doItem = opcoes.filter((o) => o.itemId === item.id);
      const usada = registradas[0] && doItem.find((o) => o.exercicioId === registradas[0]!.exercicioId);
      const opcao = usada ?? doItem.find((o) => o.padrao) ?? doItem[0];
      return { series: deload ? seriesNoDeload(item.series) : item.series, porLado: opcao?.porLado ?? false, registradas };
    }),
  );
}
