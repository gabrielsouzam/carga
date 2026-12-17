export type ConfigAccess = { issuer: string; urlChaves: string; aud: string };

/**
 * Monta issuer e URL das chaves a partir do domínio do time, com ou sem https:// e barra final.
 * Devolve null se a configuração estiver incompleta: o jose não confere `aud` nem `iss` quando
 * recebe undefined, então sem configuração nenhum token pode ser aceito.
 */
export function montarConfigAccess(dominio: string | undefined, aud: string | undefined): ConfigAccess | null {
  const host = dominio?.trim().toLowerCase().replace(/^https:\/\//, "").replace(/\/+$/, "");
  const audLimpo = aud?.trim();
  if (!host || !audLimpo || !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(host)) return null;
  const issuer = `https://${host}`;
  return { issuer, urlChaves: `${issuer}/cdn-cgi/access/certs`, aud: audLimpo };
}

export type Credencial = { tipo: "token"; token: string } | { tipo: "dev"; email: string } | { tipo: "nenhuma" };

/** Se houver token, ele é sempre a credencial: um token inválido nunca cai no atalho de dev. */
export function escolherCredencial(entrada: {
  token: string | undefined;
  emailDev: string | undefined;
  atalhoDev: boolean;
}): Credencial {
  if (entrada.token) return { tipo: "token", token: entrada.token };
  const email = entrada.emailDev?.trim();
  if (entrada.atalhoDev && email) return { tipo: "dev", email };
  return { tipo: "nenhuma" };
}
