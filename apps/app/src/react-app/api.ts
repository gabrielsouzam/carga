import type { Erro } from "../worker/api/tipos";

export type Resposta<T> =
  | { ok: true; status: number; dados: T }
  | { ok: false; status: number; erro: string; corpo: unknown };

/** fetch para /api, com os tipos de worker/api/tipos.ts. Nunca lança: erro de rede vira status 0. */
export async function pedir<T>(metodo: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", caminho: string, corpo?: unknown): Promise<Resposta<T>> {
  try {
    const r = await fetch(`/api${caminho}`, {
      method: metodo,
      headers: corpo === undefined ? {} : { "Content-Type": "application/json" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    const json: unknown = r.status === 204 ? null : await r.json().catch(() => null);
    if (r.ok) return { ok: true, status: r.status, dados: json as T };
    const erro = (json as Erro | null)?.erro ?? `Erro ${r.status}`;
    return { ok: false, status: r.status, erro, corpo: json };
  } catch {
    return { ok: false, status: 0, erro: "Sem conexão com o servidor.", corpo: null };
  }
}
