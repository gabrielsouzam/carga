import { Hono } from "hono";
import { type Ambiente, autenticar } from "./auth/middleware";

const app = new Hono<Ambiente>().basePath("/api");

const rotas = app
  .get("/saude", (c) => c.json({ ok: true }))
  // A ordem importa: só /saude fica aberta. Rotas novas entram depois desta linha.
  .use(autenticar());

/** Tipo usado pelo cliente RPC do Hono (hono/client) no frontend. */
export type AppType = typeof rotas;

export default app;
