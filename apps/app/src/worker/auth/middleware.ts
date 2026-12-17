import { usuario } from "@carga/db";
import { sql } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import { createRemoteJWKSet, errors, type JWTVerifyGetKey } from "jose";
import { criarDb } from "../db";
import { escolherCredencial, montarConfigAccess } from "./config";
import { emailDoToken } from "./token";

declare const __ATALHO_DEV__: boolean;

export type Ambiente = {
  /** DEV_EMAIL vem de .dev.vars e só existe em desenvolvimento. */
  Bindings: Env & { DEV_EMAIL?: string };
  Variables: { usuarioId: number };
};

type Dependencias = {
  atalhoDev: boolean;
  chavesDe: (url: string) => JWTVerifyGetKey;
  /** Recebe o e-mail em minúsculas. */
  buscarUsuarios: (d1: D1Database, email: string) => Promise<{ id: number }[]>;
};

// Reaproveitado entre requisições do mesmo isolate, para não buscar as chaves toda vez.
const chavesPorUrl = new Map<string, JWTVerifyGetKey>();

function chavesRemotas(url: string): JWTVerifyGetKey {
  let chaves = chavesPorUrl.get(url);
  if (!chaves) {
    chaves = createRemoteJWKSet(new URL(url));
    chavesPorUrl.set(url, chaves);
  }
  return chaves;
}

const padrao: Dependencias = {
  // Constante definida no vite.config.ts. Sem o Vite ela não existe, e o atalho fica desligado.
  atalhoDev: typeof __ATALHO_DEV__ !== "undefined" && __ATALHO_DEV__,
  chavesDe: chavesRemotas,
  buscarUsuarios: (d1, email) =>
    criarDb(d1)
      .select({ id: usuario.id })
      .from(usuario)
      .where(sql`lower(${usuario.email}) = ${email}`)
      .limit(2),
};

/** Exige login e deixa o `usuarioId` no contexto: `c.get("usuarioId")`. */
export function autenticar(dependencias: Partial<Dependencias> = {}) {
  const { atalhoDev, chavesDe, buscarUsuarios } = { ...padrao, ...dependencias };

  return createMiddleware<Ambiente>(async (c, next) => {
    const credencial = escolherCredencial({
      token: c.req.header("Cf-Access-Jwt-Assertion"),
      emailDev: c.env.DEV_EMAIL,
      atalhoDev,
    });
    if (credencial.tipo === "nenhuma") return c.json({ erro: "Não autenticado" }, 401);

    let email: string;
    if (credencial.tipo === "dev") {
      email = credencial.email;
    } else {
      const config = montarConfigAccess(c.env.ACCESS_TEAM_DOMAIN, c.env.ACCESS_AUD);
      if (!config) {
        console.error("auth: ACCESS_TEAM_DOMAIN ou ACCESS_AUD sem valor válido");
        return c.json({ erro: "Não autenticado" }, 401);
      }
      try {
        email = await emailDoToken(credencial.token, config, chavesDe(config.urlChaves));
      } catch (e) {
        // Só o motivo: nem o token nem o e-mail vão para o log.
        console.warn("auth: token recusado:", e instanceof errors.JOSEError ? `${e.code} ${e.message}` : String(e));
        return c.json({ erro: "Não autenticado" }, 401);
      }
    }

    const encontrados = await buscarUsuarios(c.env.DB, email.toLowerCase());
    const [encontrado] = encontrados;
    if (!encontrado || encontrados.length > 1) {
      console.warn(encontrado ? "auth: mais de um usuário com o mesmo e-mail" : "auth: e-mail sem usuário");
      return c.json({ erro: "Sem acesso" }, 403);
    }

    c.set("usuarioId", encontrado.id);
    await next();
  });
}
