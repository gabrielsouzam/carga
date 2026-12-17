import { type JWTVerifyGetKey, jwtVerify } from "jose";
import type { ConfigAccess } from "./config";

/** Valida o JWT do Access e devolve o e-mail. Lança erro se algo não conferir. */
export async function emailDoToken(token: string, config: ConfigAccess, chaves: JWTVerifyGetKey): Promise<string> {
  const { payload } = await jwtVerify(token, chaves, {
    issuer: config.issuer,
    audience: config.aud,
    algorithms: ["RS256"],
    requiredClaims: ["exp"],
  });
  // Token de serviço é válido, mas não tem e-mail.
  if (typeof payload.email !== "string" || !payload.email.trim()) throw new Error("token sem e-mail");
  return payload.email.trim();
}
