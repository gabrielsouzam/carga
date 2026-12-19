export const MAX_OBSERVACAO = 1000;

type Lida = { ok: true; observacao: string | null } | { ok: false; erro: string };

/**
 * Uma observação (da sessão ou da atividade): texto ou null. O texto é aparado e vazio vira
 * null. No máximo 1000 caracteres depois de aparar.
 */
export function lerTextoObservacao(valor: unknown): Lida {
  if (valor === null) return { ok: true, observacao: null };
  if (typeof valor !== "string") return { ok: false, erro: "A observação deve ser um texto." };
  const texto = valor.trim();
  if (texto.length > MAX_OBSERVACAO) {
    return { ok: false, erro: `A observação pode ter no máximo ${MAX_OBSERVACAO} caracteres.` };
  }
  return { ok: true, observacao: texto === "" ? null : texto };
}

/** Corpo do PATCH /sessoes/:id: `{ observacao }`. */
export function lerObservacao(corpo: unknown): Lida {
  if (typeof corpo !== "object" || corpo === null || !("observacao" in corpo)) {
    return { ok: false, erro: "Envie { observacao }." };
  }
  return lerTextoObservacao((corpo as { observacao: unknown }).observacao);
}
