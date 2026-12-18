import type { RespostaHoje, SessaoAbertaResumo } from "../worker/api/tipos";

export type BotaoPrincipal = "comecar" | "continuar" | "ver";

export interface EstadoHoje {
  /** Treino mostrado na tela; null num dia sem musculação sem escolha. */
  treinoId: number | null;
  botao: BotaoPrincipal;
  /** Sessão aberta que não é a do treino mostrado hoje: vira o aviso "… está em aberto". */
  aviso: SessaoAbertaResumo | null;
}

/**
 * Qual treino mostrar e o que o botão principal faz. Sem escolha do usuário, mostra o
 * treino da sessão aberta de hoje, senão o finalizado hoje, senão o do dia.
 */
export function estadoHoje(dados: RespostaHoje, escolhido: number | null): EstadoHoje {
  const aberta = dados.sessaoAberta;
  const abertaDeHoje = aberta && aberta.data === dados.data ? aberta : null;
  const treinoId = escolhido ?? abertaDeHoje?.treinoId ?? dados.finalizadasHoje[0] ?? dados.treinoDoDia;

  const continua = abertaDeHoje !== null && abertaDeHoje.treinoId === treinoId;
  const botao: BotaoPrincipal = continua
    ? "continuar"
    : treinoId !== null && dados.finalizadasHoje.includes(treinoId)
      ? "ver"
      : "comecar";

  return { treinoId, botao, aviso: aberta && !continua ? aberta : null };
}
