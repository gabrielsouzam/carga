import { sql } from "drizzle-orm";
import { type AnySQLiteColumn, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/*
 * Quatro partes:
 * - plano (ciclo, treino, item_treino, exercicio, exercicio_musculo, opcao_item): o que deveria ser feito;
 * - registro (sessao, serie): o que foi feito;
 * - atividade: corrida e futebol, fora do plano e da progressão;
 * - avaliacao e medida: dobras e circunferências, também fora da progressão.
 * Um ciclo novo é criado quando o plano muda, para o histórico continuar apontando
 * para os itens que existiam na época.
 */

export const usuario = sqliteTable("usuario", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  nome: text("nome").notNull(),
  criadoEm: text("criado_em").notNull().default(sql`(CURRENT_TIMESTAMP)`),
});

export const ciclo = sqliteTable(
  "ciclo",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    usuarioId: integer("usuario_id")
      .notNull()
      .references(() => usuario.id),
    /** YYYY-MM-DD. Define a semana do ciclo e a fase de adaptação. */
    dataInicio: text("data_inicio").notNull(),
    dataFim: text("data_fim"),
    observacao: text("observacao"),
  },
  (t) => [index("ciclo_usuario_idx").on(t.usuarioId)],
);

export const treino = sqliteTable("treino", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  cicloId: integer("ciclo_id")
    .notNull()
    .references(() => ciclo.id),
  nome: text("nome").notNull(),
  /** 0 = domingo ... 6 = sábado, como Date.getDay(). */
  diaSemana: integer("dia_semana").notNull(),
});

/** Movimento concreto, como "Agachamento livre" ou "Agachamento no hack". */
export const exercicio = sqliteTable("exercicio", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nome: text("nome").notNull().unique(),
  /** Nome curto para os chips de variação ("Livre", "Hack"). Nulo: a tela usa o nome. */
  nomeCurto: text("nome_curto"),
  tipoCarga: text("tipo_carga", { enum: ["normal", "assistida", "corporal"] })
    .notNull()
    .default("normal"),
  porLado: integer("por_lado", { mode: "boolean" }).notNull().default(false),
  /** Menor salto de carga do equipamento, em kg. */
  incremento: real("incremento").notNull(),
});

/** Códigos de músculo. Iguais a MUSCULOS do domain (um teste confere). */
export const CODIGOS_MUSCULO = [
  "peito",
  "costas",
  "deltoide_lateral",
  "triceps",
  "biceps",
  "quadriceps",
  "posterior",
  "gluteo",
  "panturrilha",
  "abdomen",
] as const;

/**
 * Músculos trabalhados por um exercício, para o volume semanal (direta vale 1, indireta 0,5).
 * Um exercício tem no máximo um papel por músculo. Vem do seed, a partir de plano.ts.
 */
export const exercicioMusculo = sqliteTable(
  "exercicio_musculo",
  {
    exercicioId: integer("exercicio_id")
      .notNull()
      .references(() => exercicio.id),
    musculo: text("musculo", { enum: CODIGOS_MUSCULO }).notNull(),
    papel: text("papel", { enum: ["direto", "indireto"] }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.exercicioId, t.musculo] })],
);

/**
 * A vaga dentro do treino: "exercício 1 do Inferior A, 3 × 6 a 10". Com `sessao_id`, é um
 * exercício extra, que só existe naquela sessão e não faz parte do plano.
 */
export const itemTreino = sqliteTable(
  "item_treino",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    treinoId: integer("treino_id")
      .notNull()
      .references(() => treino.id),
    ordem: integer("ordem").notNull(),
    series: integer("series").notNull(),
    repsMin: integer("reps_min").notNull(),
    repsMax: integer("reps_max").notNull(),
    rirMin: integer("rir_min").notNull(),
    rirMax: integer("rir_max").notNull(),
    descansoMinSeg: integer("descanso_min_seg").notNull(),
    descansoMaxSeg: integer("descanso_max_seg").notNull(),
    observacao: text("observacao"),
    /** Nula nos itens do plano. Consultas do plano devem filtrar por ela. */
    sessaoId: integer("sessao_id").references((): AnySQLiteColumn => sessao.id),
  },
  (t) => [index("item_treino_treino_idx").on(t.treinoId), index("item_treino_sessao_idx").on(t.sessaoId)],
);

/** Variações aceitas por um item. Exatamente uma é a padrão; o banco garante no máximo uma. */
export const opcaoItem = sqliteTable(
  "opcao_item",
  {
    itemId: integer("item_id")
      .notNull()
      .references(() => itemTreino.id),
    exercicioId: integer("exercicio_id")
      .notNull()
      .references(() => exercicio.id),
    padrao: integer("padrao", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.itemId, t.exercicioId] }),
    uniqueIndex("opcao_item_padrao_unq")
      .on(t.itemId)
      .where(sql`${t.padrao} = 1`),
  ],
);

export const sessao = sqliteTable(
  "sessao",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    usuarioId: integer("usuario_id")
      .notNull()
      .references(() => usuario.id),
    treinoId: integer("treino_id")
      .notNull()
      .references(() => treino.id),
    /** YYYY-MM-DD no fuso do usuário. */
    data: text("data").notNull(),
    /**
     * Data e hora em UTC, no formato de CURRENT_TIMESTAMP. Nula enquanto o treino está aberto.
     * A última sessão de um exercício (sugestão, pré-preenchimento e histórico) considera
     * só as finalizadas.
     */
    finalizadaEm: text("finalizada_em"),
    observacao: text("observacao"),
    criadoEm: text("criado_em").notNull().default(sql`(CURRENT_TIMESTAMP)`),
  },
  (t) => [
    index("sessao_usuario_data_idx").on(t.usuarioId, t.data),
    /** No máximo uma sessão aberta por usuário. */
    uniqueIndex("sessao_aberta_unq")
      .on(t.usuarioId)
      .where(sql`${t.finalizadaEm} is null`),
  ],
);

export const serie = sqliteTable(
  "serie",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sessaoId: integer("sessao_id")
      .notNull()
      .references(() => sessao.id, { onDelete: "cascade" }),
    itemId: integer("item_id")
      .notNull()
      .references(() => itemTreino.id),
    /** A variação feita. A progressão é calculada por exercício, não por item. */
    exercicioId: integer("exercicio_id")
      .notNull()
      .references(() => exercicio.id),
    numero: integer("numero").notNull(),
    /** Só em exercícios por lado. */
    lado: text("lado", { enum: ["E", "D"] }),
    /** kg; na carga assistida é a assistência; no peso do corpo é o peso extra. */
    carga: real("carga").notNull(),
    reps: integer("reps").notNull(),
    rir: integer("rir").notNull(),
  },
  (t) => [
    /*
     * Impede gravar a mesma série duas vezes. No SQLite, NULL não conflita com NULL em
     * índice único, por isso o lado nulo vira '-'. É um CASE e não coalesce(lado, '-')
     * porque o drizzle-kit 0.31 corta a expressão na vírgula e gera SQL inválido.
     */
    uniqueIndex("serie_unq").on(
      t.sessaoId,
      t.itemId,
      t.numero,
      sql`(case when ${t.lado} is null then '-' else ${t.lado} end)`,
    ),
    index("serie_sessao_idx").on(t.sessaoId),
    index("serie_exercicio_idx").on(t.exercicioId, t.sessaoId),
  ],
);

/**
 * Corrida e futebol, lançados depois e com data editável. Fora do plano e de qualquer regra
 * de progressão: não têm séries nem entram na "última sessão" de um exercício.
 */
export const atividade = sqliteTable(
  "atividade",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    usuarioId: integer("usuario_id")
      .notNull()
      .references(() => usuario.id),
    tipo: text("tipo", { enum: ["corrida", "futebol"] }).notNull(),
    /** YYYY-MM-DD no fuso do usuário. Editável. */
    data: text("data").notNull(),
    duracaoMin: integer("duracao_min").notNull(),
    /** Só na corrida, e opcional nela. */
    distanciaKm: real("distancia_km"),
    /** Esforço percebido, de 0 a 10. */
    esforco: integer("esforco"),
    observacao: text("observacao"),
    criadoEm: text("criado_em").notNull().default(sql`(CURRENT_TIMESTAMP)`),
  },
  (t) => [index("atividade_usuario_data_idx").on(t.usuarioId, t.data)],
);

/**
 * Semanas marcadas como deload, pela segunda-feira. Na semana de deload a meta é metade das
 * séries, e as sessões dela não contam como "última sessão" nem como anterior no histórico.
 * Só a semana atual ou a próxima podem ser marcadas ou desmarcadas (regra no domain).
 */
export const deload = sqliteTable(
  "deload",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    usuarioId: integer("usuario_id")
      .notNull()
      .references(() => usuario.id),
    /** YYYY-MM-DD, sempre uma segunda-feira. */
    semanaInicio: text("semana_inicio").notNull(),
    criadoEm: text("criado_em").notNull().default(sql`(CURRENT_TIMESTAMP)`),
  },
  (t) => [uniqueIndex("deload_usuario_semana_unq").on(t.usuarioId, t.semanaInicio)],
);

/** Pontos de medida. Iguais a PONTOS do domain (um teste confere). */
export const CODIGOS_PONTO = [
  "peitoral",
  "axilar_media",
  "triceps",
  "subescapular",
  "abdominal",
  "suprailiaca",
  "coxa",
  "biceps",
  "panturrilha",
  "torax",
  "cintura",
  "abdomen",
  "quadril",
  "braco_d",
  "braco_e",
  "coxa_d",
  "coxa_e",
  "panturrilha_d",
  "panturrilha_e",
] as const;

/**
 * Avaliação de dobras e circunferências, feita por um avaliador e lançada depois. Uma por dia.
 * Fora de progressão, sugestão, volume e deload.
 */
export const avaliacao = sqliteTable(
  "avaliacao",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    usuarioId: integer("usuario_id")
      .notNull()
      .references(() => usuario.id),
    /** YYYY-MM-DD no fuso do usuário. Editável. */
    data: text("data").notNull(),
    pesoKg: real("peso_kg"),
    observacao: text("observacao"),
    criadoEm: text("criado_em").notNull().default(sql`(CURRENT_TIMESTAMP)`),
  },
  (t) => [uniqueIndex("avaliacao_usuario_data_unq").on(t.usuarioId, t.data)],
);

/**
 * Um valor medido numa avaliação: dobra em mm ou circunferência em cm (o tipo vem do catálogo
 * do domain). Apagar a avaliação apaga as medidas no mesmo batch.
 */
export const medida = sqliteTable(
  "medida",
  {
    avaliacaoId: integer("avaliacao_id")
      .notNull()
      .references(() => avaliacao.id),
    ponto: text("ponto", { enum: CODIGOS_PONTO }).notNull(),
    valor: real("valor").notNull(),
  },
  (t) => [primaryKey({ columns: [t.avaliacaoId, t.ponto] })],
);
