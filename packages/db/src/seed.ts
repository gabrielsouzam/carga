import { exerciciosDoPlano, plano, type TreinoPlano } from "./plano";

/*
 * Monta o SQL do seed do plano inicial. Função pura, sem APIs do Node:
 * quem grava o arquivo é scripts/gerar-seed.ts.
 */

export interface ConfigSeed {
  email: string;
  nome: string;
  /** YYYY-MM-DD. */
  dataInicio: string;
}

const VARIAVEIS = ["SEED_EMAIL", "SEED_NOME", "SEED_DATA_INICIO"] as const;

export function lerConfigSeed(env: Record<string, string | undefined>): ConfigSeed {
  const faltando = VARIAVEIS.filter((v) => !env[v]?.trim());
  if (faltando.length > 0) {
    throw new Error(
      `Faltam variáveis de ambiente: ${faltando.join(", ")}.\n` +
        "Exemplo: SEED_EMAIL=voce@exemplo.com SEED_NOME=Gabriel SEED_DATA_INICIO=2026-12-14 pnpm --filter @carga/db seed:gerar",
    );
  }
  const dataInicio = env.SEED_DATA_INICIO!.trim();
  if (!dataValida(dataInicio)) {
    throw new Error(`SEED_DATA_INICIO deve ser uma data válida no formato YYYY-MM-DD. Recebido: "${dataInicio}".`);
  }
  return { email: env.SEED_EMAIL!.trim().toLowerCase(), nome: env.SEED_NOME!.trim(), dataInicio };
}

function dataValida(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Literal SQL entre aspas simples, com as aspas internas dobradas. */
export function escaparTexto(s: string): string {
  return `'${s.replaceAll("'", "''")}'`;
}

const bool = (b: boolean) => (b ? "1" : "0");

export const GUARDA_SESSOES =
  "INSERT INTO usuario (email, nome)\n" +
  "SELECT NULL, 'seed bloqueado: já existem sessões registradas'\n" +
  "WHERE EXISTS (SELECT 1 FROM sessao);";

export function montarSeedSql(config: ConfigSeed, p: TreinoPlano[] = plano): string {
  // Já vem em minúsculas de lerConfigSeed; repetido aqui para quem chamar direto.
  const email = escaparTexto(config.email.toLowerCase());
  const linhas: string[] = [
    "-- Gerado por `pnpm --filter @carga/db seed:gerar` a partir de src/plano.ts. Não edite.",
    "-- Contém o e-mail do usuário: fica fora do git.",
    "--",
    "-- Recria o plano inteiro (ciclo, treinos, itens, exercícios com os músculos e opções) e faz upsert do usuário.",
    "-- Rodar de novo não duplica dados.",
    "--",
    "-- Guarda: a primeira instrução tenta inserir um usuário com e-mail NULL quando já existe",
    "-- alguma sessão registrada. Isso falha com NOT NULL antes de qualquer DELETE e o D1 para",
    "-- no primeiro erro, então nada é apagado. Sem sessões, ela não insere nada.",
    "-- Não dá para depender das FKs: sem transação, os DELETE anteriores ao que falhasse já",
    "-- teriam rodado e o plano ficaria pela metade.",
    "--",
    "-- O e-mail é gravado em minúsculas, mas o ON CONFLICT(email) diferencia maiúsculas. O UPDATE",
    "-- converte antes um e-mail antigo com maiúsculas, para não criar um segundo usuário. Ele vem",
    "-- antes dos DELETE: se falhar (já existem as duas versões), nada foi apagado.",
    "",
    GUARDA_SESSOES,
    "",
    `UPDATE usuario SET email = lower(email) WHERE lower(email) = ${email} AND email <> ${email};`,
    "",
    "DELETE FROM opcao_item;",
    "DELETE FROM item_treino;",
    "DELETE FROM treino;",
    "DELETE FROM ciclo;",
    "DELETE FROM exercicio_musculo;",
    "DELETE FROM exercicio;",
    "",
    `INSERT INTO usuario (email, nome) VALUES (${email}, ${escaparTexto(config.nome)}) ON CONFLICT(email) DO UPDATE SET nome = excluded.nome;`,
    "",
    `INSERT INTO ciclo (id, usuario_id, data_inicio) VALUES (1, (SELECT id FROM usuario WHERE email = ${email}), ${escaparTexto(config.dataInicio)});`,
    "",
  ];

  const idExercicio = new Map<string, number>();
  const musculos: string[] = [];
  exerciciosDoPlano(p).forEach((e, i) => {
    const id = i + 1;
    idExercicio.set(e.nome, id);
    linhas.push(
      `INSERT INTO exercicio (id, nome, nome_curto, tipo_carga, por_lado, incremento) VALUES (${id}, ${escaparTexto(e.nome)}, ${escaparTexto(e.nomeCurto)}, ${escaparTexto(e.tipoCarga)}, ${bool(e.porLado)}, ${e.incremento});`,
    );
    for (const papel of ["direto", "indireto"] as const) {
      for (const m of e.musculos[papel]) {
        musculos.push(
          `INSERT INTO exercicio_musculo (exercicio_id, musculo, papel) VALUES (${id}, ${escaparTexto(m)}, ${escaparTexto(papel)});`,
        );
      }
    }
  });
  linhas.push("", ...musculos, "");

  p.forEach((t, i) => {
    linhas.push(
      `INSERT INTO treino (id, ciclo_id, nome, dia_semana) VALUES (${i + 1}, 1, ${escaparTexto(t.nome)}, ${t.diaSemana});`,
    );
  });
  linhas.push("");

  const opcoes: string[] = [];
  let idItem = 0;
  p.forEach((t, iTreino) => {
    t.itens.forEach((item, iItem) => {
      idItem++;
      linhas.push(
        "INSERT INTO item_treino (id, treino_id, ordem, series, reps_min, reps_max, rir_min, rir_max, descanso_min_seg, descanso_max_seg, observacao) VALUES (" +
          [
            idItem,
            iTreino + 1,
            iItem + 1,
            item.series,
            item.reps[0],
            item.reps[1],
            item.rir[0],
            item.rir[1],
            item.descanso[0],
            item.descanso[1],
            escaparTexto(item.observacao),
          ].join(", ") +
          ");",
      );
      item.opcoes.forEach((o, iOpcao) => {
        opcoes.push(
          `INSERT INTO opcao_item (item_id, exercicio_id, padrao) VALUES (${idItem}, ${idExercicio.get(o.nome)}, ${bool(iOpcao === 0)});`,
        );
      });
    });
  });
  linhas.push("", ...opcoes, "");

  return linhas.join("\n");
}
