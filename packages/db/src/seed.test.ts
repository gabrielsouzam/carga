import { describe, expect, it } from "vitest";
import { type ExercicioPlano, plano, type TreinoPlano } from "./plano";
import { GUARDA_SESSOES, escaparTexto, lerConfigSeed, montarSeedSql } from "./seed";

const config = { email: "dev@local.test", nome: "Gabriel", dataInicio: "2026-12-14" };
const sql = montarSeedSql(config);

/** Linhas de INSERT ... VALUES de uma tabela (a guarda usa SELECT e não entra). */
const inserts = (texto: string, tabela: string) =>
  texto.split("\n").filter((l) => l.startsWith(`INSERT INTO ${tabela} (`) && l.includes(" VALUES ("));

/** Instruções SQL, sem as linhas de comentário. */
const instrucoes = (texto: string) =>
  texto
    .split("\n")
    .filter((l) => !l.startsWith("--"))
    .join("\n")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);

describe("montarSeedSql com o plano real", () => {
  it.each([
    ["usuario", 1],
    ["ciclo", 1],
    ["exercicio", 32],
    ["treino", 4],
    ["item_treino", 26],
    ["opcao_item", 34],
    ["exercicio_musculo", 47],
  ])("insere %s %i vez(es)", (tabela, n) => {
    expect(inserts(sql, tabela)).toHaveLength(n);
  });

  it("não mexe nas atividades, nos deloads nem nas avaliações", () => {
    expect(sql).not.toMatch(/\batividade\b/);
    expect(sql).not.toMatch(/\bdeload\b/);
    expect(sql).not.toMatch(/\bavaliacao\b/);
    expect(sql).not.toMatch(/\bmedida\b/);
  });

  it("começa pela guarda de sessões, antes de qualquer DELETE", () => {
    expect(instrucoes(sql)[0]).toBe(GUARDA_SESSOES.replace(/;$/, ""));
    expect(GUARDA_SESSOES).toContain("SELECT NULL,");
    expect(GUARDA_SESSOES).toContain("WHERE EXISTS (SELECT 1 FROM sessao)");
    const guarda = sql.indexOf(GUARDA_SESSOES);
    const deletes = [...sql.matchAll(/^DELETE FROM /gm)].map((m) => m.index);
    expect(deletes).toHaveLength(6);
    for (const d of deletes) expect(guarda).toBeLessThan(d);
  });

  it("converte um e-mail antigo com maiúsculas depois da guarda e antes do primeiro DELETE", () => {
    const update =
      "UPDATE usuario SET email = lower(email) WHERE lower(email) = 'dev@local.test' AND email <> 'dev@local.test'";
    expect(instrucoes(sql)[1]).toBe(update);
    const posicao = sql.indexOf(update);
    expect(sql.indexOf(GUARDA_SESSOES)).toBeLessThan(posicao);
    expect(posicao).toBeLessThan(sql.indexOf("DELETE FROM "));
  });

  it("usa o e-mail em minúsculas e escapado no UPDATE, no upsert e no ciclo", () => {
    const outro = montarSeedSql({ ...config, email: "O'Neil@Local.Test" });
    const esperado = "'o''neil@local.test'";
    expect(instrucoes(outro)[1]).toBe(
      `UPDATE usuario SET email = lower(email) WHERE lower(email) = ${esperado} AND email <> ${esperado}`,
    );
    expect(inserts(outro, "usuario")[0]).toContain(`VALUES (${esperado},`);
    expect(inserts(outro, "ciclo")[0]).toContain(`WHERE email = ${esperado})`);
    expect(outro).not.toMatch(/O''Neil/);
  });

  it("apaga dos filhos para os pais, antes de inserir", () => {
    const ordem = [...sql.matchAll(/^DELETE FROM (\w+);/gm)].map((m) => m[1]);
    expect(ordem).toEqual(["opcao_item", "item_treino", "treino", "ciclo", "exercicio_musculo", "exercicio"]);
    const ultimoDelete = sql.lastIndexOf("DELETE FROM ");
    const primeiroInsert = sql.search(/^INSERT INTO \w+ \([^)]*\) VALUES/m);
    expect(ultimoDelete).toBeLessThan(primeiroInsert);
  });

  it("faz upsert do usuário pelo e-mail", () => {
    expect(inserts(sql, "usuario")[0]).toContain("ON CONFLICT(email) DO UPDATE SET nome = excluded.nome");
  });

  it("cria o ciclo com a data de início e o usuário pelo e-mail", () => {
    expect(inserts(sql, "ciclo")[0]).toBe(
      "INSERT INTO ciclo (id, usuario_id, data_inicio) VALUES (1, (SELECT id FROM usuario WHERE email = 'dev@local.test'), '2026-12-14');",
    );
  });

  it("marca só a primeira opção de cada item como padrão", () => {
    const opcoes = inserts(sql, "opcao_item").map((l) => {
      const [item, exercicio, padrao] = l.match(/VALUES \((\d+), (\d+), (\d)\)/)!.slice(1).map(Number);
      return { item, exercicio, padrao };
    });
    const porItem = new Map<number, typeof opcoes>();
    for (const o of opcoes) porItem.set(o.item!, [...(porItem.get(o.item!) ?? []), o]);
    expect(porItem.size).toBe(26);
    for (const lista of porItem.values()) {
      expect(lista.filter((o) => o.padrao === 1)).toHaveLength(1);
      expect(lista[0]!.padrao).toBe(1);
    }
  });

  it("guarda a ordem do plano nos itens", () => {
    const itensInferiorA = inserts(sql, "item_treino").filter((l) => /VALUES \(\d+, 1, /.test(l));
    expect(itensInferiorA.map((l) => Number(l.match(/VALUES \(\d+, 1, (\d+),/)![1]))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("cadastra a mesa flexora uma vez e a usa em dois itens", () => {
    const linha = inserts(sql, "exercicio").filter((l) => l.includes("'Mesa flexora sentada'"));
    expect(linha).toHaveLength(1);
    const id = linha[0]!.match(/VALUES \((\d+),/)![1];
    expect(inserts(sql, "opcao_item").filter((l) => l.includes(`, ${id}, `))).toHaveLength(2);
  });

  it("grava nome curto, tipo de carga, por lado e incremento", () => {
    expect(sql).toContain("'Barra fixa no graviton', 'Barra fixa', 'assistida', 0, 5);");
    expect(sql).toContain("'Elevação lateral no cabo', 'Elevação no cabo', 'normal', 1, 2.5);");
    expect(sql).toContain("'Elevação de pernas na barra', 'Na barra', 'corporal', 0, 2);");
  });

  it("dá nome curto diferente às variações de um mesmo item", () => {
    for (const t of plano) {
      for (const i of t.itens) {
        const curtos = i.opcoes.map((o) => o.nomeCurto);
        expect(new Set(curtos).size, `${t.nome}: ${curtos.join(", ")}`).toBe(curtos.length);
      }
    }
  });

  it("insere os músculos com o id do exercício e o papel", () => {
    const id = inserts(sql, "exercicio")
      .find((l) => l.includes("'Supino reto com barra'"))!
      .match(/VALUES \((\d+),/)![1];
    expect(inserts(sql, "exercicio_musculo").filter((l) => l.includes(`VALUES (${id}, `))).toEqual([
      `INSERT INTO exercicio_musculo (exercicio_id, musculo, papel) VALUES (${id}, 'peito', 'direto');`,
      `INSERT INTO exercicio_musculo (exercicio_id, musculo, papel) VALUES (${id}, 'triceps', 'indireto');`,
    ]);
  });

  it("mantém acentos e o símbolo de grau", () => {
    expect(sql).toContain("'Leg press 45°'");
    expect(sql).toContain("'Desça até o joelho passar de 90°.'");
  });
});

describe("escape de aspas simples", () => {
  it("dobra as aspas e envolve em aspas", () => {
    expect(escaparTexto("D'água")).toBe("'D''água'");
    expect(escaparTexto("sem aspas")).toBe("'sem aspas'");
    expect(escaparTexto("''")).toBe("''''''");
  });

  it("escapa nome, e-mail, exercício e observação no SQL", () => {
    const ex: ExercicioPlano = {
      nome: "Rosca 'martelo'",
      nomeCurto: "D'outra",
      tipoCarga: "normal",
      porLado: false,
      incremento: 2,
      musculos: { direto: ["biceps"], indireto: [] },
    };
    const p: TreinoPlano[] = [
      {
        nome: "Treino d'teste",
        diaSemana: 1,
        itens: [{ opcoes: [ex], series: 3, reps: [8, 12], rir: [1, 2], descanso: [90, 90], observacao: "Cotovelo a 90°, sem 'roubar'." }],
      },
    ];
    const s = montarSeedSql({ email: "o'neil@x.com", nome: "O'Neil", dataInicio: "2026-12-14" }, p);
    expect(s).toContain("VALUES ('o''neil@x.com', 'O''Neil')");
    expect(s).toContain("WHERE email = 'o''neil@x.com'");
    expect(s).toContain("'Rosca ''martelo'''");
    expect(s).toContain("'D''outra'");
    expect(s).toContain("'Treino d''teste'");
    expect(s).toContain("'Cotovelo a 90°, sem ''roubar''.'");
    // Fora dos literais não sobra aspa ímpar: o total de aspas em cada linha é par.
    for (const l of s.split("\n").filter((x) => !x.startsWith("--"))) {
      expect((l.match(/'/g) ?? []).length % 2).toBe(0);
    }
  });
});

describe("lerConfigSeed", () => {
  const env = { SEED_EMAIL: "dev@local.test", SEED_NOME: "Gabriel", SEED_DATA_INICIO: "2026-12-14" };

  it("lê as três variáveis", () => {
    expect(lerConfigSeed(env)).toEqual(config);
  });

  it("grava o e-mail em minúsculas e sem espaços", () => {
    expect(lerConfigSeed({ ...env, SEED_EMAIL: " Dev@Local.Test " }).email).toBe("dev@local.test");
  });

  it("lista as variáveis que faltam", () => {
    expect(() => lerConfigSeed({})).toThrow(/SEED_EMAIL, SEED_NOME, SEED_DATA_INICIO/);
    expect(() => lerConfigSeed({ ...env, SEED_NOME: "  " })).toThrow(/Faltam variáveis de ambiente: SEED_NOME\./);
  });

  it.each(["2026-13-01", "2026-02-30", "17/12/2026", "2026-1-5"])("recusa a data %s", (data) => {
    expect(() => lerConfigSeed({ ...env, SEED_DATA_INICIO: data })).toThrow(/YYYY-MM-DD/);
  });
});
