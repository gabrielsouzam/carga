import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { lerConfigSeed, montarSeedSql } from "../src/seed";

// Gera seed/seed.sql a partir de src/plano.ts. Aplique com
// `pnpm --filter @carga/app db:seed:local` (ou db:seed:remote).
try {
  const config = lerConfigSeed(process.env);
  const sql = montarSeedSql(config);
  const pasta = fileURLToPath(new URL("../seed/", import.meta.url));
  mkdirSync(pasta, { recursive: true });
  const arquivo = `${pasta}seed.sql`;
  writeFileSync(arquivo, sql, "utf8");

  const contar = (tabela: string) => sql.match(new RegExp(`^INSERT INTO ${tabela} \\(`, "gm"))?.length ?? 0;
  console.log(`Seed gravado em ${arquivo}`);
  console.log(
    ["exercicio", "exercicio_musculo", "treino", "item_treino", "opcao_item"].map((t) => `${t}: ${contar(t)}`).join(", "),
  );
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
