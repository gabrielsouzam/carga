import { Hono } from "hono";

const app = new Hono<{ Bindings: Env }>().basePath("/api");

const rotas = app.get("/saude", (c) => c.json({ ok: true }));

/** Tipo usado pelo cliente RPC do Hono (hono/client) no frontend. */
export type AppType = typeof rotas;

export default app;
