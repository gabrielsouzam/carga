import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => ({
  plugins: [react(), cloudflare()],
  define: {
    /*
     * Liga o login por DEV_EMAIL só no servidor de desenvolvimento. Em todo `vite build` vira
     * `false` fixo no código. Não use import.meta.env.DEV: ele depende de NODE_ENV.
     */
    __ATALHO_DEV__: JSON.stringify(command === "serve"),
  },
}));
