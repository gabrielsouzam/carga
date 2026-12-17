import { defineConfig } from "drizzle-kit";

// Só gera os arquivos SQL. Quem aplica as migrações no D1 é o Wrangler,
// que lê esta pasta pelo migrations_dir do apps/app/wrangler.json.
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/schema.ts",
  out: "./migrations",
});
