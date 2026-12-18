import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { item, opcao, sessao } from "./api/fixtures";
import type { Ambiente } from "./auth/middleware";
import { criarApp } from "./index";
import type { Repositorio } from "./repositorio";

const USUARIO = 7;
const env = { DEV_EMAIL: "dev@local.test" } as unknown as Ambiente["Bindings"];
// Quinta, 17/12/2026, 15h em Fortaleza.
const agora = () => new Date("2026-12-17T18:00:00Z");

/** Repositório falso: cada método não sobrescrito falha, para o teste dizer o que usa. */
function repositorioFalso(sobrescrever: Partial<Repositorio>): Repositorio {
  return new Proxy(sobrescrever as Repositorio, {
    get(alvo, nome: string) {
      if (nome in alvo) return alvo[nome as keyof Repositorio];
      return () => Promise.reject(new Error(`repositório falso: ${nome} não esperado`));
    },
  });
}

function montar(sobrescrever: Partial<Repositorio> = {}) {
  const repo = repositorioFalso(sobrescrever);
  const app = criarApp({
    auth: { atalhoDev: true, buscarUsuarios: async () => [{ id: USUARIO }] },
    repositorio: () => repo,
    agora,
  });
  const pedir = (caminho: string, init: RequestInit = {}) => app.request(caminho, init, env);
  const json = (metodo: string, corpo: unknown): RequestInit => ({
    method: metodo,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });
  return { pedir, json };
}

const ciclo = { id: 1, dataInicio: "2026-12-14" };
const superiorA = { id: 2, nome: "Superior A", diaSemana: 2 };
const abertaDe = (p: { treinoId: number; data: string; treinoNome?: string }) => ({
  id: 5,
  treinoNome: "Superior A",
  series: 2,
  observacao: null,
  ...p,
});
const corpoSerie = { itemId: 1, exercicioId: 10, numero: 1, lado: null, carga: 60, reps: 10, rir: 2 };

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("rotas", () => {
  it("respondem 401 sem login", async () => {
    const app = criarApp({ auth: { atalhoDev: false }, repositorio: () => repositorioFalso({}) });
    for (const [metodo, caminho] of [
      ["GET", "/api/hoje"],
      ["GET", "/api/treinos/1"],
      ["POST", "/api/sessoes"],
      ["PUT", "/api/sessoes/1/series"],
      ["DELETE", "/api/sessoes/1/series/1"],
      ["POST", "/api/sessoes/1/finalizar"],
      ["PATCH", "/api/sessoes/1"],
      ["GET", "/api/historico?exercicios=10"],
    ]) {
      expect((await app.request(caminho!, { method: metodo }, env)).status, `${metodo} ${caminho}`).toBe(401);
    }
  });

  describe("sessão de outro usuário responde 404", () => {
    // O repositório filtra por usuario_id: para outro usuário, a sessão não existe.
    const sessaoDoUsuario = vi.fn(async () => null);

    it.each([
      ["PUT", "/api/sessoes/9/series"],
      ["DELETE", "/api/sessoes/9/series/3"],
      ["POST", "/api/sessoes/9/finalizar"],
      ["PATCH", "/api/sessoes/9"],
    ])("%s %s", async (metodo, caminho) => {
      const { pedir, json } = montar({ sessaoDoUsuario });
      const r = await pedir(caminho, json(metodo, { ...corpoSerie, observacao: "x" }));
      expect(r.status).toBe(404);
      expect(sessaoDoUsuario).toHaveBeenLastCalledWith(USUARIO, 9);
    });
  });

  describe("POST /api/sessoes", () => {
    const base = {
      cicloAtual: async () => ciclo,
      treinoDoCiclo: async (id: number) => (id === 2 ? superiorA : null),
    };

    it("responde 409 com outra sessão aberta, sem abrir nada", async () => {
      const abrirSessao = vi.fn();
      const { pedir, json } = montar({
        ...base,
        sessaoAberta: async () => abertaDe({ treinoId: 1, treinoNome: "Inferior A", data: "2026-12-17" }),
        abrirSessao,
      });
      const r = await pedir("/api/sessoes", json("POST", { treinoId: 2 }));
      expect(r.status).toBe(409);
      expect(await r.json()).toMatchObject({
        sessaoAberta: { id: 5, treinoId: 1, treinoNome: "Inferior A", data: "2026-12-17" },
      });
      expect(abrirSessao).not.toHaveBeenCalled();
    });

    it("responde 409 com a sessão aberta de ontem, mesmo sendo do mesmo treino", async () => {
      const { pedir, json } = montar({ ...base, sessaoAberta: async () => abertaDe({ treinoId: 2, data: "2026-12-16" }) });
      const r = await pedir("/api/sessoes", json("POST", { treinoId: 2 }));
      expect(r.status).toBe(409);
      expect(await r.json()).toMatchObject({ sessaoAberta: { id: 5, treinoId: 2, data: "2026-12-16" } });
    });

    it("devolve a sessão aberta de hoje do mesmo treino", async () => {
      const { pedir, json } = montar({ ...base, sessaoAberta: async () => abertaDe({ treinoId: 2, data: "2026-12-17" }) });
      const r = await pedir("/api/sessoes", json("POST", { treinoId: 2 }));
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({ id: 5, treinoId: 2, data: "2026-12-17" });
    });

    it("abre com a data local de hoje", async () => {
      const abrirSessao = vi.fn(async (_u: number, treinoId: number, data: string) => sessao({ id: 6, treinoId, data }));
      const { pedir, json } = montar({ ...base, sessaoAberta: async () => null, abrirSessao });
      const r = await pedir("/api/sessoes", json("POST", { treinoId: 2 }));
      expect(r.status).toBe(201);
      expect(abrirSessao).toHaveBeenCalledWith(USUARIO, 2, "2026-12-17");
    });

    it("trata o erro do índice sessao_aberta_unq como 409", async () => {
      const sessaoAberta = vi
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(abertaDe({ treinoId: 3, treinoNome: "Superior B", data: "2026-12-17" }));
      const erro = new Error("Failed query", {
        cause: new Error("D1_ERROR: UNIQUE constraint failed: sessao.usuario_id: SQLITE_CONSTRAINT"),
      });
      const { pedir, json } = montar({ ...base, sessaoAberta, abrirSessao: async () => Promise.reject(erro) });
      const r = await pedir("/api/sessoes", json("POST", { treinoId: 2 }));
      expect(r.status).toBe(409);
      expect(await r.json()).toMatchObject({ sessaoAberta: { treinoNome: "Superior B" } });
    });

    it("responde 404 para treino fora do ciclo atual e 400 sem treinoId", async () => {
      const { pedir, json } = montar({ ...base });
      expect((await pedir("/api/sessoes", json("POST", { treinoId: 99 }))).status).toBe(404);
      expect((await pedir("/api/sessoes", json("POST", {}))).status).toBe(400);
    });
  });

  describe("PUT /api/sessoes/:id/series", () => {
    const base = {
      sessaoDoUsuario: async () => sessao({ id: 9 }),
      item: async () => item(),
      opcoesDoTreino: async () => [opcao()],
    };

    it("grava pelo upsert e devolve a série", async () => {
      const upsertSerie = vi.fn(async (sessaoId: number) => ({ id: 1, sessaoId, ...corpoSerie }));
      const { pedir, json } = montar({ ...base, seriesDasSessoes: async () => [], upsertSerie });
      const r = await pedir("/api/sessoes/9/series", json("PUT", corpoSerie));
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({ id: 1, ...corpoSerie });
      expect(upsertSerie).toHaveBeenCalledWith(9, corpoSerie);
    });

    it("responde 400 em português para entrada inválida", async () => {
      const { pedir, json } = montar({ ...base });
      const r = await pedir("/api/sessoes/9/series", json("PUT", { ...corpoSerie, carga: -5 }));
      expect(r.status).toBe(400);
      expect(await r.json()).toEqual({ erro: "A carga não pode ser negativa." });
    });

    it("responde 409 se o item já tem outra variação nesta sessão", async () => {
      const { pedir, json } = montar({
        ...base,
        opcoesDoTreino: async () => [opcao(), opcao({ exercicioId: 11, padrao: false })],
        seriesDasSessoes: async () => [{ id: 1, sessaoId: 9, ...corpoSerie, exercicioId: 11 }],
      });
      const r = await pedir("/api/sessoes/9/series", json("PUT", { ...corpoSerie, numero: 2 }));
      expect(r.status).toBe(409);
    });
  });

  it("GET /api/hoje responde 409 sem ciclo", async () => {
    const { pedir } = montar({ cicloAtual: async () => null });
    const r = await pedir("/api/hoje");
    expect(r.status).toBe(409);
    expect((await r.json()) as { erro: string }).toMatchObject({ erro: expect.stringContaining("seed") });
  });

  it("GET /api/hoje usa a data local e a semana de segunda a domingo", async () => {
    const finalizadasEntre = vi.fn(async () => []);
    const { pedir } = montar({
      cicloAtual: async () => ciclo,
      treinosDoCiclo: async () => [],
      sessaoAberta: async () => null,
      finalizadasEntre,
    });
    const r = await pedir("/api/hoje");
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ data: "2026-12-17", treinoDoDia: null, semana: 1 });
    expect(finalizadasEntre).toHaveBeenCalledWith(USUARIO, "2026-12-14", "2026-12-20");
  });

  describe("PATCH /api/sessoes/:id", () => {
    const gravarObservacao = vi.fn(async (_u: number, id: number, observacao: string | null) => ({ id, observacao }));

    it.each([
      ["  Dormi mal.  ", "Dormi mal."],
      ["   ", null],
    ])("grava %j como %j", async (enviado, gravado) => {
      const { pedir, json } = montar({ sessaoDoUsuario: async () => sessao({ id: 9 }), gravarObservacao });
      const r = await pedir("/api/sessoes/9", json("PATCH", { observacao: enviado }));
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({ id: 9, observacao: gravado });
      expect(gravarObservacao).toHaveBeenLastCalledWith(USUARIO, 9, gravado);
    });

    it("vale com a sessão já finalizada", async () => {
      const { pedir, json } = montar({
        sessaoDoUsuario: async () => sessao({ id: 9, finalizadaEm: "2026-12-17 20:00:00" }),
        gravarObservacao,
      });
      expect((await pedir("/api/sessoes/9", json("PATCH", { observacao: "ok" }))).status).toBe(200);
    });

    it("responde 400 acima de 1000 caracteres, sem gravar", async () => {
      gravarObservacao.mockClear();
      const { pedir, json } = montar({ sessaoDoUsuario: async () => sessao({ id: 9 }), gravarObservacao });
      const r = await pedir("/api/sessoes/9", json("PATCH", { observacao: "a".repeat(1001) }));
      expect(r.status).toBe(400);
      expect(await r.json()).toEqual({ erro: "A observação pode ter no máximo 1000 caracteres." });
      expect(gravarObservacao).not.toHaveBeenCalled();
    });
  });

  describe("GET /api/historico", () => {
    it("responde 400 em português para lista inválida", async () => {
      const { pedir } = montar();
      for (const q of ["", "?exercicios=", "?exercicios=0", "?exercicios=a", `?exercicios=${Array.from({ length: 11 }, (_, i) => i + 1).join(",")}`]) {
        const r = await pedir(`/api/historico${q}`);
        expect(r.status, q).toBe(400);
        expect(((await r.json()) as { erro: string }).erro).toMatch(/exercício/);
      }
    });

    it("busca do usuário logado e monta as entradas", async () => {
      const historico = vi.fn(async () => [
        {
          id: 1,
          sessaoId: 3,
          itemId: 1,
          exercicioId: 10,
          numero: 1,
          lado: null,
          carga: 60,
          reps: 10,
          rir: 2,
          data: "2026-12-14",
          criadoEm: "2026-12-14 21:00:00",
          finalizadaEm: "2026-12-14 22:00:00",
          observacao: null,
          treinoNome: "Inferior A",
          nome: "Agachamento livre",
          nomeCurto: "Livre",
          tipoCarga: "normal" as const,
        },
      ]);
      const { pedir } = montar({ historico });
      const r = await pedir("/api/historico?exercicios=10,11");
      expect(r.status).toBe(200);
      expect(historico).toHaveBeenCalledWith(USUARIO, [10, 11]);
      expect(await r.json()).toMatchObject({ entradas: [{ sessaoId: 3, nomeCurto: "Livre", carga: 60, emAndamento: false }] });
    });

    it("exercício nunca feito dá lista vazia", async () => {
      const { pedir } = montar({ historico: async () => [] });
      const r = await pedir("/api/historico?exercicios=999");
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({ entradas: [] });
    });
  });

  it("DELETE responde 400 com a sessão finalizada", async () => {
    const { pedir } = montar({ sessaoDoUsuario: async () => sessao({ finalizadaEm: "2026-12-17 20:00:00" }) });
    expect((await pedir("/api/sessoes/1/series/2", { method: "DELETE" })).status).toBe(400);
  });
});
