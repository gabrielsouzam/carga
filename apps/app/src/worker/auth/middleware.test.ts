import { Hono } from "hono";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../index";
import { type Ambiente, autenticar } from "./middleware";

const ISSUER = "https://time.cloudflareaccess.com";
const AUD = "aud-do-app";
const env = { ACCESS_TEAM_DOMAIN: "time.cloudflareaccess.com", ACCESS_AUD: AUD } as unknown as Ambiente["Bindings"];
const envComDev = { ...env, DEV_EMAIL: "dev@local.test" };

const certa = await generateKeyPair("RS256");
const outra = await generateKeyPair("RS256");
const jwks = createLocalJWKSet({ keys: [{ ...(await exportJWK(certa.publicKey)), kid: "k1", alg: "RS256" }] });

type Opcoes = { email?: unknown; iss?: string; aud?: string; exp?: string | null; chave?: CryptoKey };

function assinar({ email = "gabriel@exemplo.com", iss = ISSUER, aud = AUD, exp = "1h", chave }: Opcoes = {}) {
  const jwt = new SignJWT(email === null ? {} : { email })
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setIssuer(iss)
    .setAudience([aud])
    .setIssuedAt();
  if (exp) jwt.setExpirationTime(exp);
  return jwt.sign(chave ?? certa.privateKey);
}

function montar({ atalhoDev = false, usuarios = [{ id: 7 }] as { id: number }[] } = {}) {
  const buscarUsuarios = vi.fn(async () => usuarios);
  const chavesDe = vi.fn(() => jwks);
  const teste = new Hono<Ambiente>()
    .use(autenticar({ atalhoDev, chavesDe, buscarUsuarios }))
    .get("/eu", (c) => c.json({ usuarioId: c.get("usuarioId") }));
  const pedir = (token?: string, ambiente = env) =>
    teste.request("/eu", { headers: token ? { "Cf-Access-Jwt-Assertion": token } : {} }, ambiente);
  return { pedir, buscarUsuarios, chavesDe };
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("autenticar", () => {
  it("aceita token válido, busca em minúsculas e deixa o usuarioId no contexto", async () => {
    const { pedir, buscarUsuarios, chavesDe } = montar();
    const r = await pedir(await assinar({ email: "Gabriel@Exemplo.com" }));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ usuarioId: 7 });
    expect(buscarUsuarios).toHaveBeenCalledWith(undefined, "gabriel@exemplo.com");
    expect(chavesDe).toHaveBeenCalledWith(`${ISSUER}/cdn-cgi/access/certs`);
  });

  it.each<[string, Opcoes]>([
    ["assinado por outra chave", { chave: outra.privateKey }],
    ["com aud de outra aplicação", { aud: "outro" }],
    ["com iss de outro time", { iss: "https://outro.cloudflareaccess.com" }],
    ["expirado", { exp: "-1h" }],
    ["sem exp", { exp: null }],
    ["sem e-mail", { email: null }],
    ["com e-mail vazio", { email: " " }],
    ["com e-mail que não é texto", { email: 1 }],
  ])("responde 401 para token %s, mesmo com o atalho de dev ligado", async (_, opcoes) => {
    const { pedir, buscarUsuarios } = montar({ atalhoDev: true });
    expect((await pedir(await assinar(opcoes), envComDev)).status).toBe(401);
    expect(buscarUsuarios).not.toHaveBeenCalled();
  });

  it("responde 401 para token malformado", async () => {
    expect((await montar().pedir("abc")).status).toBe(401);
  });

  it.each(["ACCESS_TEAM_DOMAIN", "ACCESS_AUD"])("responde 401 para token válido se faltar %s", async (nome) => {
    const { pedir } = montar();
    expect((await pedir(await assinar(), { ...env, [nome]: undefined } as typeof env)).status).toBe(401);
  });

  it("responde 401 sem token com DEV_EMAIL definido e o atalho desligado", async () => {
    expect((await montar().pedir(undefined, envComDev)).status).toBe(401);
  });

  it("usa DEV_EMAIL com o atalho ligado", async () => {
    const { pedir, buscarUsuarios } = montar({ atalhoDev: true });
    expect((await pedir(undefined, envComDev)).status).toBe(200);
    expect(buscarUsuarios).toHaveBeenCalledWith(undefined, "dev@local.test");
  });

  it("responde 403 se o e-mail não tiver usuário", async () => {
    expect((await montar({ usuarios: [] }).pedir(await assinar())).status).toBe(403);
  });

  it("responde 403 e registra no log se houver mais de um usuário", async () => {
    const { pedir } = montar({ usuarios: [{ id: 1 }, { id: 2 }] });
    expect((await pedir(await assinar())).status).toBe(403);
    expect(console.warn).toHaveBeenCalledWith("auth: mais de um usuário com o mesmo e-mail");
  });
});

// Aqui o app é o real, sem a constante do Vite: o atalho tem que estar desligado.
describe("app", () => {
  it("deixa /api/saude aberta", async () => {
    expect((await app.request("/api/saude", {}, envComDev)).status).toBe(200);
  });

  it("responde 401 no resto, sem confiar no cabeçalho de e-mail", async () => {
    const headers = { "Cf-Access-Authenticated-User-Email": "dev@local.test" };
    expect((await app.request("/api/qualquer", { headers }, envComDev)).status).toBe(401);
  });
});
