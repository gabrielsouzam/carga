import type { TipoCarga } from "@carga/domain";

/*
 * Plano inicial (documento "Treino híbrido Upper/Lower", dez/2026).
 * Serve de fonte para o seed do primeiro ciclo.
 *
 * Os incrementos são palpites por tipo de equipamento
 * (barra 2,5 kg, halter 2 kg, máquina 5 kg, cabo 2,5 kg).
 * Ajuste ao que existe na sua academia antes de rodar o seed.
 */

export interface ExercicioPlano {
  nome: string;
  /** Para os chips de variação. */
  nomeCurto: string;
  tipoCarga: TipoCarga;
  porLado: boolean;
  incremento: number;
}

export interface ItemPlano {
  /** A primeira opção é a padrão. Mais de uma = variações aceitas. */
  opcoes: ExercicioPlano[];
  series: number;
  reps: [number, number];
  rir: [number, number];
  /** Segundos. */
  descanso: [number, number];
  observacao: string;
}

export interface TreinoPlano {
  nome: string;
  /** 0 = domingo ... 6 = sábado. */
  diaSemana: number;
  itens: ItemPlano[];
}

const ex = (
  nome: string,
  nomeCurto: string,
  incremento: number,
  extra: Partial<Pick<ExercicioPlano, "tipoCarga" | "porLado">> = {},
): ExercicioPlano => ({
  nome,
  nomeCurto,
  incremento,
  tipoCarga: extra.tipoCarga ?? "normal",
  porLado: extra.porLado ?? false,
});

const E = {
  agachamentoLivre: ex("Agachamento livre", "Livre", 2.5),
  agachamentoHack: ex("Agachamento no hack", "Hack", 5),
  legPress: ex("Leg press 45°", "Leg press", 5),
  extensora: ex("Cadeira extensora", "Extensora", 5),
  mesaFlexora: ex("Mesa flexora sentada", "Mesa flexora", 5),
  panturrilhaMaquina: ex("Panturrilha em pé na máquina", "Máquina", 5),
  panturrilhaSmith: ex("Panturrilha em pé no smith", "Smith", 5),
  panturrilhaLegPress: ex("Panturrilha no leg press", "Leg press", 5),
  abdominalPolia: ex("Abdominal ajoelhado na polia", "Abdominal", 5),
  supinoReto: ex("Supino reto com barra", "Supino", 2.5),
  remadaHalteres: ex("Remada com halteres apoiado no banco inclinado", "Remada", 2),
  supinoInclinadoHalteres: ex("Supino inclinado com halteres", "Inclinado", 2),
  puxadaAberta: ex("Puxada frontal com pegada aberta", "Puxada", 5),
  elevacaoLateralHalteres: ex("Elevação lateral com halteres", "Elevação", 1),
  tricepsFrances: ex("Tríceps francês na polia com corda", "Tríceps", 2.5),
  roscaInclinada: ex("Rosca inclinada com halteres", "Rosca", 2),
  barraGraviton: ex("Barra fixa no graviton", "Barra fixa", 5, { tipoCarga: "assistida" }),
  puxadaSupinada: ex("Puxada com pegada supinada", "Puxada supinada", 5),
  supinoInclinadoBarra: ex("Supino inclinado com barra", "Barra", 2.5),
  supinoInclinadoMaquina: ex("Supino inclinado na máquina", "Máquina", 5),
  remadaBaixa: ex("Remada baixa no cabo com triângulo", "Remada baixa", 5),
  crucifixoCabo: ex("Crucifixo no cabo", "Cabo", 2.5),
  peckDeck: ex("Peck deck", "Peck deck", 5),
  elevacaoLateralCabo: ex("Elevação lateral no cabo", "Elevação no cabo", 2.5, { porLado: true }),
  tricepsTesta: ex("Tríceps testa com barra W", "Tríceps testa", 2),
  roscaScottBarra: ex("Rosca Scott com barra W", "Barra W", 2),
  roscaScottMaquina: ex("Rosca Scott na máquina", "Máquina", 5),
  stiff: ex("Stiff (terra romeno) com barra", "Stiff", 2.5),
  bulgaro: ex("Agachamento búlgaro com halteres", "Búlgaro", 2, { porLado: true }),
  elevacaoPelvica: ex("Elevação pélvica com barra", "Elevação pélvica", 2.5),
  elevacaoPernasBarra: ex("Elevação de pernas na barra", "Na barra", 2, { tipoCarga: "corporal" }),
  elevacaoPernasBanco: ex("Elevação de pernas no banco", "No banco", 2, { tipoCarga: "corporal" }),
} as const;

export const plano: TreinoPlano[] = [
  {
    nome: "Inferior A",
    diaSemana: 1,
    itens: [
      { opcoes: [E.agachamentoLivre, E.agachamentoHack], series: 3, reps: [6, 10], rir: [1, 2], descanso: [180, 180], observacao: "Desça com a coxa abaixo da linha do joelho, se a mobilidade deixar." },
      { opcoes: [E.legPress], series: 2, reps: [10, 12], rir: [1, 2], descanso: [120, 120], observacao: "Desça até o joelho passar de 90°." },
      { opcoes: [E.extensora], series: 3, reps: [10, 15], rir: [0, 1], descanso: [90, 90], observacao: "Segure 1 segundo em cima." },
      { opcoes: [E.mesaFlexora], series: 2, reps: [10, 12], rir: [0, 1], descanso: [90, 90], observacao: "Tronco inclinado para a frente." },
      { opcoes: [E.panturrilhaMaquina, E.panturrilhaSmith], series: 3, reps: [10, 15], rir: [0, 1], descanso: [90, 90], observacao: "Pausa de 1 a 2 s embaixo, com a panturrilha alongada." },
      { opcoes: [E.abdominalPolia], series: 3, reps: [10, 15], rir: [1, 2], descanso: [60, 60], observacao: "Enrole a coluna, sem puxar com os braços." },
    ],
  },
  {
    nome: "Superior A",
    diaSemana: 2,
    itens: [
      { opcoes: [E.supinoReto], series: 3, reps: [6, 10], rir: [1, 2], descanso: [120, 180], observacao: "Desça a barra até encostar no peito." },
      { opcoes: [E.remadaHalteres], series: 3, reps: [8, 12], rir: [1, 2], descanso: [120, 120], observacao: "Com o peito no banco, a lombar descansa." },
      { opcoes: [E.supinoInclinadoHalteres], series: 2, reps: [8, 12], rir: [1, 2], descanso: [120, 120], observacao: "Banco entre 30° e 45°." },
      { opcoes: [E.puxadaAberta], series: 2, reps: [8, 12], rir: [1, 2], descanso: [120, 120], observacao: "Puxe a barra até a altura do queixo." },
      { opcoes: [E.elevacaoLateralHalteres], series: 3, reps: [12, 15], rir: [0, 1], descanso: [90, 90], observacao: "Suba até a altura do ombro." },
      { opcoes: [E.tricepsFrances], series: 2, reps: [10, 15], rir: [0, 1], descanso: [90, 90], observacao: "De costas para a polia, com os braços acima da cabeça." },
      { opcoes: [E.roscaInclinada], series: 2, reps: [10, 15], rir: [0, 1], descanso: [90, 90], observacao: "Banco a 45°, cotovelos parados." },
    ],
  },
  {
    nome: "Superior B",
    diaSemana: 5,
    itens: [
      { opcoes: [E.barraGraviton, E.puxadaSupinada], series: 3, reps: [6, 10], rir: [1, 2], descanso: [120, 180], observacao: "Use o graviton se ainda não fizer 6 barras." },
      { opcoes: [E.supinoInclinadoBarra, E.supinoInclinadoMaquina], series: 3, reps: [6, 10], rir: [1, 2], descanso: [120, 180], observacao: "Desça a barra até a parte de cima do peito." },
      { opcoes: [E.remadaBaixa], series: 3, reps: [8, 12], rir: [1, 2], descanso: [120, 120], observacao: "Deixe os ombros irem à frente na volta." },
      { opcoes: [E.crucifixoCabo, E.peckDeck], series: 2, reps: [10, 15], rir: [0, 1], descanso: [90, 90], observacao: "Abra até sentir o peito alongar." },
      { opcoes: [E.elevacaoLateralCabo], series: 3, reps: [12, 15], rir: [0, 1], descanso: [90, 90], observacao: "Polia na altura do quadril, um braço por vez." },
      { opcoes: [E.tricepsTesta], series: 2, reps: [10, 15], rir: [0, 1], descanso: [90, 90], observacao: "Leve a barra para trás da cabeça." },
      { opcoes: [E.roscaScottBarra, E.roscaScottMaquina], series: 2, reps: [10, 15], rir: [0, 1], descanso: [90, 90], observacao: "Estique o braço quase todo embaixo." },
    ],
  },
  {
    nome: "Inferior B",
    diaSemana: 6,
    itens: [
      { opcoes: [E.stiff], series: 3, reps: [6, 10], rir: [1, 2], descanso: [180, 180], observacao: "Desça até sentir o posterior alongar, com a coluna neutra." },
      { opcoes: [E.mesaFlexora], series: 3, reps: [10, 12], rir: [0, 1], descanso: [120, 120], observacao: "Tronco inclinado para a frente." },
      { opcoes: [E.bulgaro], series: 2, reps: [8, 12], rir: [1, 2], descanso: [120, 120], observacao: "Comece pela perna mais fraca." },
      { opcoes: [E.elevacaoPelvica], series: 2, reps: [8, 12], rir: [1, 2], descanso: [120, 120], observacao: "Segure 1 segundo em cima." },
      { opcoes: [E.panturrilhaMaquina, E.panturrilhaLegPress], series: 3, reps: [10, 15], rir: [0, 1], descanso: [90, 90], observacao: "Pausa de 1 a 2 s embaixo." },
      { opcoes: [E.elevacaoPernasBarra, E.elevacaoPernasBanco], series: 3, reps: [10, 15], rir: [1, 2], descanso: [60, 60], observacao: "Suba o quadril, além das pernas." },
    ],
  },
];

/** Catálogo sem repetição, na ordem em que aparece no plano. */
export function exerciciosDoPlano(p: TreinoPlano[] = plano): ExercicioPlano[] {
  const vistos = new Map<string, ExercicioPlano>();
  for (const t of p) for (const i of t.itens) for (const o of i.opcoes) vistos.set(o.nome, o);
  return [...vistos.values()];
}
