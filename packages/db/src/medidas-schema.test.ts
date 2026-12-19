import { PONTOS } from "@carga/domain";
import { describe, expect, it } from "vitest";
import { CODIGOS_PONTO } from "./schema";

describe("pontos de medida", () => {
  it("o enum do schema é o catálogo do domain, na mesma ordem", () => {
    expect([...CODIGOS_PONTO]).toEqual([...PONTOS]);
  });
});
