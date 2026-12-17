import { defineConfig } from "vitest/config";

// Separado do vite.config.ts para os testes não carregarem o plugin da Cloudflare.
export default defineConfig({
  test: { include: ["src/**/*.test.ts"] },
});
