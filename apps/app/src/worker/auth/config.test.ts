import { describe, expect, it } from "vitest";
import { escolherCredencial, montarConfigAccess } from "./config";

describe("montarConfigAccess", () => {
  it.each([
    "time.cloudflareaccess.com",
    "https://time.cloudflareaccess.com",
    "https://time.cloudflareaccess.com/",
    " Time.CloudflareAccess.com ",
  ])("monta issuer e URL das chaves a partir de %j", (dominio) => {
    expect(montarConfigAccess(dominio, " aud ")).toEqual({
      issuer: "https://time.cloudflareaccess.com",
      urlChaves: "https://time.cloudflareaccess.com/cdn-cgi/access/certs",
      aud: "aud",
    });
  });

  it.each([
    [undefined, "aud"],
    ["", "aud"],
    ["time.cloudflareaccess.com", undefined],
    ["time.cloudflareaccess.com", "  "],
    ["PREENCHER_COM_O_DOMINIO_DO_TIME", "aud"],
    ["http://time.cloudflareaccess.com", "aud"],
    ["cloudflareaccess.com", "aud"],
    ["time.cloudflareaccess.com.exemplo.com", "aud"],
    ["exemplo.com/time.cloudflareaccess.com", "aud"],
  ])("recusa domínio %j com aud %j", (dominio, aud) => {
    expect(montarConfigAccess(dominio, aud)).toBeNull();
  });
});

describe("escolherCredencial", () => {
  const emailDev = "dev@local.test";

  it("usa o token quando ele existe, mesmo com o atalho ligado", () => {
    expect(escolherCredencial({ token: "t", emailDev, atalhoDev: true })).toEqual({ tipo: "token", token: "t" });
  });

  it("usa o e-mail de dev sem token e com o atalho ligado", () => {
    expect(escolherCredencial({ token: undefined, emailDev, atalhoDev: true })).toEqual({
      tipo: "dev",
      email: emailDev,
    });
  });

  it("ignora o e-mail de dev com o atalho desligado", () => {
    expect(escolherCredencial({ token: undefined, emailDev, atalhoDev: false })).toEqual({ tipo: "nenhuma" });
    expect(escolherCredencial({ token: "", emailDev, atalhoDev: false })).toEqual({ tipo: "nenhuma" });
  });

  it.each([undefined, "", "  "])("não autentica com o atalho ligado e e-mail de dev %j", (vazio) => {
    expect(escolherCredencial({ token: undefined, emailDev: vazio, atalhoDev: true })).toEqual({ tipo: "nenhuma" });
  });
});
