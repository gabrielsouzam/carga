import { describe, expect, it } from "vitest";
import { lerAtividadeNova, lerIntervalo, lerPatchAtividade, mesclarPatch, montarAtividade } from "./atividades";
import type { LinhaAtividade } from "./linhas";

const HOJE = "2026-12-19";

const linha = (p: Partial<LinhaAtividade> = {}): LinhaAtividade => ({
  id: 3,
  tipo: "corrida",
  data: "2026-12-16",
  duracaoMin: 28,
  distanciaKm: 5.2,
  esforco: 6,
  observacao: null,
  criadoEm: "2026-12-16 23:00:00",
  ...p,
});

describe("lerIntervalo", () => {
  it("sem parâmetros, são os últimos 30 dias até hoje", () => {
    expect(lerIntervalo(undefined, undefined, HOJE)).toEqual({ ok: true, de: "2026-11-20", ate: HOJE });
  });

  it("só com de, vai até hoje; só com ate, volta 30 dias", () => {
    expect(lerIntervalo("2026-12-01", undefined, HOJE)).toEqual({ ok: true, de: "2026-12-01", ate: HOJE });
    expect(lerIntervalo(undefined, "2026-06-30", HOJE)).toEqual({ ok: true, de: "2026-06-01", ate: "2026-06-30" });
  });

  it("aceita até 366 dias, contando as duas pontas", () => {
    expect(lerIntervalo("2025-12-19", "2026-12-19", HOJE)).toEqual({ ok: true, de: "2025-12-19", ate: "2026-12-19" });
    expect(lerIntervalo("2025-12-18", "2026-12-19", HOJE)).toEqual({
      ok: false,
      erro: "O intervalo pode ter no máximo 366 dias.",
    });
  });

  it("recusa datas inválidas e intervalo invertido", () => {
    expect(lerIntervalo("2026-02-30", undefined, HOJE)).toEqual({ ok: false, erro: "de deve ser uma data AAAA-MM-DD." });
    expect(lerIntervalo(undefined, "ontem", HOJE)).toEqual({ ok: false, erro: "ate deve ser uma data AAAA-MM-DD." });
    expect(lerIntervalo("", undefined, HOJE)).toMatchObject({ ok: false });
    expect(lerIntervalo("2026-12-10", "2026-12-01", HOJE)).toEqual({ ok: false, erro: "de não pode ser depois de ate." });
  });
});

describe("lerAtividadeNova", () => {
  it("lê a corrida, com os opcionais nulos e a observação aparada", () => {
    expect(
      lerAtividadeNova({ tipo: "corrida", data: "2026-12-16", duracaoMin: 28, distanciaKm: 5.2, observacao: "  Calor.  " }, HOJE),
    ).toEqual({
      ok: true,
      atividade: { tipo: "corrida", data: "2026-12-16", duracaoMin: 28, distanciaKm: 5.2, esforco: null, observacao: "Calor." },
    });
  });

  it("sem data, usa hoje", () => {
    expect(lerAtividadeNova({ tipo: "futebol", duracaoMin: 90 }, HOJE)).toMatchObject({ ok: true, atividade: { data: HOJE } });
  });

  it("recusa corpo que não é objeto e campos com tipo errado", () => {
    expect(lerAtividadeNova(null, HOJE)).toEqual({ ok: false, erro: "Corpo da requisição inválido." });
    expect(lerAtividadeNova({ tipo: "corrida", duracaoMin: "28" }, HOJE)).toEqual({
      ok: false,
      erro: "duracaoMin deve ser um número.",
    });
    expect(lerAtividadeNova({ tipo: "corrida", duracaoMin: 28, distanciaKm: "5,2" }, HOJE)).toEqual({
      ok: false,
      erro: "distanciaKm deve ser um número ou nulo.",
    });
  });

  it("aplica as regras do domain", () => {
    expect(lerAtividadeNova({ tipo: "corrida", data: "2026-12-20", duracaoMin: 28 }, HOJE)).toEqual({
      ok: false,
      erro: "A data não pode ser no futuro.",
    });
    expect(lerAtividadeNova({ tipo: "futebol", duracaoMin: 90, distanciaKm: 7 }, HOJE)).toEqual({
      ok: false,
      erro: "O futebol não tem distância.",
    });
  });

  it("recusa observação longa demais", () => {
    expect(lerAtividadeNova({ tipo: "futebol", duracaoMin: 90, observacao: "x".repeat(1001) }, HOJE)).toEqual({
      ok: false,
      erro: "A observação pode ter no máximo 1000 caracteres.",
    });
  });
});

describe("lerPatchAtividade e mesclarPatch", () => {
  const patch = (corpo: unknown, atual = linha()) => {
    const lido = lerPatchAtividade(corpo);
    if (!lido.ok) return lido;
    return mesclarPatch(atual, lido.patch, HOJE);
  };

  it("troca só a data e mantém o resto", () => {
    expect(patch({ data: "2026-12-15" })).toEqual({
      ok: true,
      atividade: { tipo: "corrida", data: "2026-12-15", duracaoMin: 28, distanciaKm: 5.2, esforco: 6, observacao: null },
    });
  });

  it("valida o resultado completo: trocar para futebol com distância é 400", () => {
    expect(patch({ tipo: "futebol" })).toEqual({ ok: false, erro: "O futebol não tem distância." });
  });

  it("troca para futebol mandando a distância nula", () => {
    expect(patch({ tipo: "futebol", distanciaKm: null })).toMatchObject({
      ok: true,
      atividade: { tipo: "futebol", distanciaKm: null },
    });
  });

  it("troca para futebol uma corrida sem distância", () => {
    expect(patch({ tipo: "futebol" }, linha({ distanciaKm: null }))).toMatchObject({ ok: true });
  });

  it("limpa esforço e observação com null ou texto vazio", () => {
    expect(patch({ esforco: null, observacao: "  " }, linha({ observacao: "x" }))).toMatchObject({
      ok: true,
      atividade: { esforco: null, observacao: null },
    });
  });

  it("recusa data futura e corpo sem campo conhecido", () => {
    expect(patch({ data: "2026-12-25" })).toEqual({ ok: false, erro: "A data não pode ser no futuro." });
    expect(patch({})).toEqual({ ok: false, erro: "Envie ao menos um campo para alterar." });
    expect(patch([])).toEqual({ ok: false, erro: "Corpo da requisição inválido." });
  });
});

describe("montarAtividade", () => {
  it("calcula o ritmo da corrida com distância", () => {
    expect(montarAtividade(linha())).toEqual({
      id: 3,
      tipo: "corrida",
      data: "2026-12-16",
      duracaoMin: 28,
      distanciaKm: 5.2,
      esforco: 6,
      observacao: null,
      ritmoSegKm: 323,
    });
  });

  it("sem distância, não há ritmo", () => {
    expect(montarAtividade(linha({ tipo: "futebol", distanciaKm: null })).ritmoSegKm).toBeNull();
  });
});
