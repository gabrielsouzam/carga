import { describe, expect, it } from "vitest";
import { lerObservacao } from "./observacao";

describe("lerObservacao", () => {
  it("apara o texto", () => {
    expect(lerObservacao({ observacao: "  Dormi mal.\n" })).toEqual({ ok: true, observacao: "Dormi mal." });
  });

  it.each(["", "   ", "\n\t", null])("vazio vira null (%j)", (observacao) => {
    expect(lerObservacao({ observacao })).toEqual({ ok: true, observacao: null });
  });

  it("aceita 1000 caracteres, contados depois de aparar, e recusa 1001", () => {
    expect(lerObservacao({ observacao: ` ${"a".repeat(1000)} ` })).toMatchObject({ ok: true });
    expect(lerObservacao({ observacao: "a".repeat(1001) })).toEqual({
      ok: false,
      erro: "A observação pode ter no máximo 1000 caracteres.",
    });
  });

  it.each([null, {}, { observacao: 5 }, "texto"])("recusa corpo inválido (%j)", (corpo) => {
    expect(lerObservacao(corpo).ok).toBe(false);
  });
});
