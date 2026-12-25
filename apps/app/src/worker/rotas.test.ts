import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { item, opcao, sessao } from "./api/fixtures";
import type { LinhaAtividade, LinhaAvaliacao, LinhaExercicioCatalogo } from "./api/linhas";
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

function montar(sobrescrever: Partial<Repositorio> = {}, usuarioId = USUARIO) {
  const repo = repositorioFalso(sobrescrever);
  const app = criarApp({
    auth: { atalhoDev: true, buscarUsuarios: async () => [{ id: usuarioId }] },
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
const linhaAtividade = (p: Partial<LinhaAtividade> = {}): LinhaAtividade => ({
  id: 3,
  tipo: "corrida",
  data: "2026-12-16",
  duracaoMin: 28,
  distanciaKm: 5.2,
  esforco: null,
  observacao: null,
  criadoEm: "2026-12-16 22:00:00",
  ...p,
});
const corpoSerie = { itemId: 1, exercicioId: 10, numero: 1, lado: null, carga: 60, reps: 10, rir: 2 };
const doCatalogo = (exercicioId: number, direto: LinhaExercicioCatalogo["direto"], p: Partial<LinhaExercicioCatalogo> = {}) => ({
  exercicioId,
  nome: `Exercício ${exercicioId}`,
  nomeCurto: null,
  tipoCarga: "normal" as const,
  porLado: false,
  incremento: 2,
  direto,
  ...p,
});
// 10 é a opção do item (bíceps); 12 é do mesmo grupo; 13 não.
const catalogo = async () => [doCatalogo(10, ["biceps"]), doCatalogo(12, ["biceps"]), doCatalogo(13, ["triceps"])];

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
      ["POST", "/api/sessoes/1/extras"],
      ["DELETE", "/api/sessoes/1/extras/2"],
      ["GET", "/api/historico?exercicios=10"],
      ["GET", "/api/atividades"],
      ["POST", "/api/atividades"],
      ["PATCH", "/api/atividades/1"],
      ["DELETE", "/api/atividades/1"],
      ["GET", "/api/volume"],
      ["GET", "/api/volume/historico"],
      ["POST", "/api/deloads"],
      ["DELETE", "/api/deloads/2026-12-14"],
      ["GET", "/api/avaliacoes"],
      ["POST", "/api/avaliacoes"],
      ["PUT", "/api/avaliacoes/1"],
      ["DELETE", "/api/avaliacoes/1"],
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
      ["POST", "/api/sessoes/9/extras"],
      ["DELETE", "/api/sessoes/9/extras/3"],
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
      itensDoTreino: async () => [item()],
      opcoesDoTreino: async () => [opcao()],
      catalogo,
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

    it("aceita um exercício do mesmo grupo e recusa um de outro grupo", async () => {
      const upsertSerie = vi.fn(async (sessaoId: number) => ({ id: 1, sessaoId, ...corpoSerie, exercicioId: 12 }));
      const { pedir, json } = montar({ ...base, seriesDasSessoes: async () => [], upsertSerie });
      expect((await pedir("/api/sessoes/9/series", json("PUT", { ...corpoSerie, exercicioId: 12 }))).status).toBe(200);
      const r = await pedir("/api/sessoes/9/series", json("PUT", { ...corpoSerie, exercicioId: 13 }));
      expect(r.status).toBe(400);
      expect(await r.json()).toEqual({ erro: "O exercício não é do mesmo grupo deste item." });
      expect(upsertSerie).toHaveBeenCalledTimes(1);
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

  describe("extras da sessão", () => {
    // Item 1 é do plano (exercício 10); o 2 é um extra desta sessão (exercício 13).
    const base = {
      sessaoDoUsuario: async () => sessao({ id: 9, treinoId: 1 }),
      itensDoTreino: async () => [item(), item({ id: 2, ordem: 2, sessaoId: 9 })],
      opcoesDoTreino: async () => [opcao(), opcao({ itemId: 2, exercicioId: 13 })],
      seriesDasSessoes: async () => [],
      itensDoCicloDoTreino: async () => [{ ...item({ series: 4, repsMin: 6, repsMax: 8 }), exercicioIds: [10] }],
      catalogo,
    };
    const finalizada = async () => sessao({ id: 9, finalizadaEm: "2026-12-17 20:00:00" });

    it("POST cria com a meta de um item do mesmo músculo", async () => {
      const criarExtra = vi.fn(async (..._: Parameters<Repositorio["criarExtra"]>) => 77);
      const itensDoTreino = vi.fn(base.itensDoTreino);
      const { pedir, json } = montar({ ...base, itensDoTreino, criarExtra });
      const r = await pedir("/api/sessoes/9/extras", json("POST", { exercicioId: 12 }));
      expect(r.status).toBe(201);
      expect(await r.json()).toEqual({ itemId: 77 });
      expect(itensDoTreino).toHaveBeenCalledWith(1, 9);
      const [s, exercicioId, meta] = criarExtra.mock.calls[0]!;
      expect([s.id, exercicioId]).toEqual([9, 12]);
      expect(meta).toMatchObject({ series: 4, repsMin: 6, repsMax: 8 });
    });

    it.each([
      ["um exercício do plano", 10, 409],
      ["um que já é extra", 13, 409],
      ["um fora do catálogo", 99, 400],
      ["um id inválido", "x", 400],
    ])("POST recusa %s", async (_, exercicioId, status) => {
      const { pedir, json } = montar(base);
      expect((await pedir("/api/sessoes/9/extras", json("POST", { exercicioId }))).status).toBe(status);
    });

    it("POST e DELETE respondem 400 com a sessão finalizada", async () => {
      const { pedir, json } = montar({ ...base, sessaoDoUsuario: finalizada });
      expect((await pedir("/api/sessoes/9/extras", json("POST", { exercicioId: 12 }))).status).toBe(400);
      expect((await pedir("/api/sessoes/9/extras/2", { method: "DELETE" })).status).toBe(400);
    });

    it("DELETE remove um extra sem séries, e nunca um item do plano", async () => {
      const apagarExtra = vi.fn(async () => true);
      const { pedir } = montar({ ...base, apagarExtra });
      expect((await pedir("/api/sessoes/9/extras/1", { method: "DELETE" })).status).toBe(404);
      expect(apagarExtra).not.toHaveBeenCalled();
      expect((await pedir("/api/sessoes/9/extras/2", { method: "DELETE" })).status).toBe(204);
      expect(apagarExtra).toHaveBeenCalledWith(USUARIO, 9, 2);
    });

    it("DELETE responde 409 se o extra tem séries", async () => {
      const { pedir } = montar({
        ...base,
        seriesDasSessoes: async () => [{ id: 1, sessaoId: 9, ...corpoSerie, itemId: 2, exercicioId: 13 }],
      });
      expect((await pedir("/api/sessoes/9/extras/2", { method: "DELETE" })).status).toBe(409);
    });

    it("PUT de série: aceita no extra e recusa o exercício do extra em outro item e o item fora da sessão", async () => {
      const upsertSerie = vi.fn(async (sessaoId: number) => ({ id: 1, sessaoId, ...corpoSerie, itemId: 2, exercicioId: 13 }));
      const { pedir, json } = montar({
        ...base,
        opcoesDoTreino: async () => [opcao(), opcao({ exercicioId: 13, padrao: false }), opcao({ itemId: 2, exercicioId: 13 })],
        upsertSerie,
      });
      const put = async (p: object) => (await pedir("/api/sessoes/9/series", json("PUT", { ...corpoSerie, ...p }))).status;
      expect(await put({ itemId: 2, exercicioId: 13 })).toBe(200);
      expect(await put({ itemId: 1, exercicioId: 13 })).toBe(409);
      // Extra de outra sessão: itensDoTreino não o devolve.
      expect(await put({ itemId: 50, exercicioId: 13 })).toBe(400);
      expect(upsertSerie).toHaveBeenCalledTimes(1);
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
    const atividadesEntre = vi.fn(async () => [linhaAtividade({ data: "2026-12-16" })]);
    const { pedir } = montar({
      cicloAtual: async () => ciclo,
      treinosDoCiclo: async () => [],
      sessaoAberta: async () => null,
      finalizadasEntre,
      atividadesEntre,
      deloads: async () => [],
      seriesEntre: async () => [],
      ultimaDataAvaliacao: async () => null,
      seriesFinalizadasEntre: async () => [],
    });
    const r = await pedir("/api/hoje");
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({
      data: "2026-12-17",
      treinoDoDia: null,
      semana: 1,
      feitosNaSemana: [],
      atividadesDaSemana: [{ id: 3, data: "2026-12-16", ritmoSegKm: 323 }],
      deload: { semanaAtual: false, proximaSemana: false, seriesNaSemana: false, aviso: null },
      lembreteMedidas: null,
    });
    expect(finalizadasEntre).toHaveBeenCalledWith(USUARIO, "2026-12-14", "2026-12-20");
    expect(atividadesEntre).toHaveBeenCalledWith(USUARIO, "2026-12-14", "2026-12-20");
  });

  it("GET /api/hoje avisa o deload pelas semanas completas desde o início do ciclo", async () => {
    // Ciclo começou em 26/10: sete semanas completas com treino até o domingo 13/12.
    const quartas = ["2026-10-28", "2026-11-04", "2026-11-11", "2026-11-18", "2026-11-25", "2026-12-02", "2026-12-09"];
    const finalizadasEntre = vi.fn(async (_u: number, de: string, ate: string) =>
      quartas.filter((d) => d >= de && d <= ate).map((data) => ({ treinoId: 1, data })),
    );
    const seriesFinalizadasEntre = vi.fn(async () => []);
    const { pedir } = montar({
      cicloAtual: async () => ({ id: 1, dataInicio: "2026-10-26" }),
      treinosDoCiclo: async () => [],
      sessaoAberta: async () => null,
      finalizadasEntre,
      atividadesEntre: async () => [],
      deloads: async () => [],
      seriesEntre: async () => [{ sessaoId: 9, data: "2026-12-15", itemId: 1, exercicioId: 10, numero: 1, lado: null }],
      ultimaDataAvaliacao: async () => null,
      seriesFinalizadasEntre,
    });
    const r = await pedir("/api/hoje");
    expect(await r.json()).toMatchObject({
      deload: { semanaAtual: false, seriesNaSemana: true, aviso: { tipo: "considere", texto: "Considere uma semana de deload" } },
    });
    expect(finalizadasEntre).toHaveBeenCalledWith(USUARIO, "2026-10-26", "2026-12-13");
    // Queda: semana passada e retrasada, mais a anterior à retrasada.
    expect(seriesFinalizadasEntre).toHaveBeenCalledWith(USUARIO, "2026-11-23", "2026-12-13");
  });

  it("GET /api/hoje na semana de deload não avisa e marca a semana", async () => {
    const { pedir } = montar({
      cicloAtual: async () => ({ id: 1, dataInicio: "2026-09-07" }),
      treinosDoCiclo: async () => [],
      sessaoAberta: async () => null,
      finalizadasEntre: async () => [{ treinoId: 1, data: "2026-12-02" }],
      atividadesEntre: async () => [],
      deloads: async () => ["2026-12-14"],
      seriesEntre: async () => [],
      ultimaDataAvaliacao: async () => null,
      seriesFinalizadasEntre: async () => [],
    });
    expect(await (await pedir("/api/hoje")).json()).toMatchObject({
      deload: { semanaAtual: true, proximaSemana: false, aviso: null },
    });
  });

  it("GET /api/hoje lembra de refazer as medidas a partir de 6 semanas da última avaliação", async () => {
    const hojeCom = (ultima: string | null) => {
      const ultimaDataAvaliacao = vi.fn(async () => ultima);
      const { pedir } = montar({
        cicloAtual: async () => ciclo,
        treinosDoCiclo: async () => [],
        sessaoAberta: async () => null,
        finalizadasEntre: async () => [],
        atividadesEntre: async () => [],
        deloads: async () => [],
        seriesEntre: async () => [],
        seriesFinalizadasEntre: async () => [],
        ultimaDataAvaliacao,
      });
      return { pedir, ultimaDataAvaliacao };
    };
    const lembrete = async (ultima: string | null) => {
      const { pedir, ultimaDataAvaliacao } = hojeCom(ultima);
      const r = (await (await pedir("/api/hoje")).json()) as { lembreteMedidas: string | null };
      expect(ultimaDataAvaliacao).toHaveBeenCalledWith(USUARIO);
      return r.lembreteMedidas;
    };
    // Hoje é 17/12: 35 dias antes é 12/11 e 42 dias antes é 05/11.
    expect(await lembrete(null)).toBeNull();
    expect(await lembrete("2026-11-12")).toBeNull();
    expect(await lembrete("2026-11-05")).toBe("Hora de refazer as medidas");
  });

  describe("deloads", () => {
    it("POST marca a semana atual e responde 201", async () => {
      const criarDeload = vi.fn(async () => {});
      const { pedir, json } = montar({ deloads: async () => [], criarDeload });
      const r = await pedir("/api/deloads", json("POST", { semanaInicio: "2026-12-14" }));
      expect(r.status).toBe(201);
      expect(await r.json()).toEqual({ semanaInicio: "2026-12-14" });
      expect(criarDeload).toHaveBeenCalledWith(USUARIO, "2026-12-14");
    });

    it("POST aceita a próxima semana", async () => {
      const { pedir, json } = montar({ deloads: async () => [], criarDeload: async () => {} });
      expect((await pedir("/api/deloads", json("POST", { semanaInicio: "2026-12-21" }))).status).toBe(201);
    });

    it("POST responde 400 sem gravar: data inválida, não é segunda, semana passada ou além da próxima", async () => {
      const criarDeload = vi.fn();
      const { pedir, json } = montar({ criarDeload });
      for (const [semanaInicio, erro] of [
        [undefined, /semanaInicio/],
        ["2026-02-30", /AAAA-MM-DD/],
        ["2026-12-16", /segunda-feira/],
        ["2026-12-07", /já passou/],
        ["2026-12-28", /atual ou a próxima/],
      ] as const) {
        const r = await pedir("/api/deloads", json("POST", { semanaInicio }));
        expect(r.status, String(semanaInicio)).toBe(400);
        expect(((await r.json()) as { erro: string }).erro).toMatch(erro);
      }
      expect(criarDeload).not.toHaveBeenCalled();
    });

    it("POST responde 409 para semana já marcada", async () => {
      const criarDeload = vi.fn();
      const { pedir, json } = montar({ deloads: async () => ["2026-12-14"], criarDeload });
      const r = await pedir("/api/deloads", json("POST", { semanaInicio: "2026-12-14" }));
      expect(r.status).toBe(409);
      expect(criarDeload).not.toHaveBeenCalled();
    });

    it("POST trata o erro do índice único como 409", async () => {
      const { pedir, json } = montar({
        deloads: async () => [],
        criarDeload: async () => {
          throw new Error("UNIQUE constraint failed: deload.usuario_id, deload.semana_inicio");
        },
      });
      expect((await pedir("/api/deloads", json("POST", { semanaInicio: "2026-12-14" }))).status).toBe(409);
    });

    it("DELETE desmarca e responde 204", async () => {
      const apagarDeload = vi.fn(async () => true);
      const { pedir } = montar({ apagarDeload });
      expect((await pedir("/api/deloads/2026-12-21", { method: "DELETE" })).status).toBe(204);
      expect(apagarDeload).toHaveBeenCalledWith(USUARIO, "2026-12-21");
    });

    it("DELETE responde 404 para semana não marcada", async () => {
      const { pedir } = montar({ apagarDeload: async () => false });
      expect((await pedir("/api/deloads/2026-12-14", { method: "DELETE" })).status).toBe(404);
    });

    it("DELETE responde 400 para semana passada ou que não é segunda, sem apagar", async () => {
      const apagarDeload = vi.fn();
      const { pedir } = montar({ apagarDeload });
      for (const semana of ["2026-12-07", "2026-12-15", "2026-12-28", "x"]) {
        expect((await pedir(`/api/deloads/${semana}`, { method: "DELETE" })).status, semana).toBe(400);
      }
      expect(apagarDeload).not.toHaveBeenCalled();
    });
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
      const { pedir } = montar({ historico, deloads: async () => ["2026-12-14"] });
      const r = await pedir("/api/historico?exercicios=10,11");
      expect(r.status).toBe(200);
      expect(historico).toHaveBeenCalledWith(USUARIO, [10, 11]);
      expect(await r.json()).toMatchObject({
        entradas: [{ sessaoId: 3, nomeCurto: "Livre", carga: 60, emAndamento: false, deload: true }],
      });
    });

    it("exercício nunca feito dá lista vazia", async () => {
      const { pedir } = montar({ historico: async () => [], deloads: async () => [] });
      const r = await pedir("/api/historico?exercicios=999");
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({ entradas: [] });
    });
  });

  describe("GET /api/volume", () => {
    it("responde 400 em português para semana inválida, que não é segunda ou futura", async () => {
      const { pedir } = montar();
      for (const [q, erro] of [
        ["2026-13-01", "semana deve ser uma data AAAA-MM-DD."],
        ["2026-12-15", "semana deve ser uma segunda-feira."],
        ["2026-12-21", "A semana não pode ser no futuro."],
      ]) {
        const r = await pedir(`/api/volume?semana=${q}`);
        expect(r.status, q).toBe(400);
        expect(await r.json()).toEqual({ erro });
      }
    });

    it("responde 409 sem ciclo", async () => {
      const { pedir } = montar({ cicloAtual: async () => null });
      expect((await pedir("/api/volume")).status).toBe(409);
    });

    it("usa a semana de hoje sem parâmetro e monta feito e planejado", async () => {
      const seriesEntre = vi.fn(async () => [{ sessaoId: 5, data: "2026-12-15", itemId: 1, exercicioId: 11, numero: 1, lado: null }]);
      const itensPlanejadosDoCiclo = vi.fn(async () => [{ itemId: 1, series: 3, exercicioId: 10 }]);
      const musculosDosExercicios = vi.fn(async () => [
        { exercicioId: 10, musculo: "quadriceps" as const, papel: "direto" as const },
        { exercicioId: 11, musculo: "quadriceps" as const, papel: "direto" as const },
        { exercicioId: 11, musculo: "gluteo" as const, papel: "indireto" as const },
      ]);
      const { pedir } = montar({
        cicloAtual: async () => ciclo,
        seriesEntre,
        itensPlanejadosDoCiclo,
        musculosDosExercicios,
        deloads: async () => [],
      });
      const r = await pedir("/api/volume");
      expect(r.status).toBe(200);
      expect(seriesEntre).toHaveBeenCalledWith(USUARIO, "2026-12-14", "2026-12-20");
      expect(itensPlanejadosDoCiclo).toHaveBeenCalledWith(ciclo.id);
      expect(musculosDosExercicios).toHaveBeenCalledWith([11, 10]);
      const corpo = (await r.json()) as { inicio: string; fim: string; musculos: { musculo: string }[] };
      expect(corpo).toMatchObject({ inicio: "2026-12-14", fim: "2026-12-20", inicioSemanaAtual: "2026-12-14", deload: false });
      expect(corpo.musculos.find((m) => m.musculo === "quadriceps")).toEqual({
        musculo: "quadriceps",
        nome: "Quadríceps",
        feito: { diretas: 1, indiretas: 0, total: 1 },
        planejado: { diretas: 3, indiretas: 0, total: 3 },
      });
    });

    it("aceita uma semana passada", async () => {
      const seriesEntre = vi.fn(async () => []);
      const { pedir } = montar({
        cicloAtual: async () => ciclo,
        seriesEntre,
        itensPlanejadosDoCiclo: async () => [],
        musculosDosExercicios: async () => [],
        deloads: async () => [],
      });
      expect((await pedir("/api/volume?semana=2026-11-30")).status).toBe(200);
      expect(seriesEntre).toHaveBeenCalledWith(USUARIO, "2026-11-30", "2026-12-06");
    });

    it("usa a meta reduzida no planejado da semana de deload", async () => {
      const { pedir } = montar({
        cicloAtual: async () => ciclo,
        seriesEntre: async () => [],
        itensPlanejadosDoCiclo: async () => [{ itemId: 1, series: 3, exercicioId: 10 }],
        musculosDosExercicios: async () => [{ exercicioId: 10, musculo: "quadriceps" as const, papel: "direto" as const }],
        deloads: async () => ["2026-12-07"],
      });
      const corpo = (await (await pedir("/api/volume?semana=2026-12-07")).json()) as {
        deload: boolean;
        musculos: { musculo: string; planejado: { diretas: number } }[];
      };
      expect(corpo.deload).toBe(true);
      expect(corpo.musculos.find((m) => m.musculo === "quadriceps")!.planejado.diretas).toBe(2);
    });
  });

  describe("GET /api/volume/historico", () => {
    const repoVolume = (u = USUARIO) => {
      // Banco com séries de dois usuários: o repositório filtra por usuario_id.
      const banco = [
        { usuarioId: USUARIO, sessaoId: 5, data: "2026-12-15", itemId: 1, exercicioId: 10, numero: 1, lado: null },
        { usuarioId: 99, sessaoId: 6, data: "2026-12-15", itemId: 1, exercicioId: 10, numero: 1, lado: null },
        { usuarioId: 99, sessaoId: 6, data: "2026-12-15", itemId: 1, exercicioId: 10, numero: 2, lado: null },
      ];
      const seriesEntre = vi.fn(async (usuarioId: number, de: string, ate: string) =>
        banco
          .filter((s) => s.usuarioId === usuarioId && s.data >= de && s.data <= ate)
          .map(({ usuarioId: _, ...s }) => s),
      );
      const deloads = vi.fn(async () => ["2026-12-07"]);
      return {
        seriesEntre,
        deloads,
        ...montar(
          {
            cicloAtual: async () => ciclo,
            seriesEntre,
            itensPlanejadosDoCiclo: async () => [{ itemId: 1, series: 3, exercicioId: 10 }],
            musculosDosExercicios: async () => [{ exercicioId: 10, musculo: "quadriceps" as const, papel: "direto" as const }],
            deloads,
          },
          u,
        ),
      };
    };
    type Corpo = {
      semanas: { inicio: string; deload: boolean; emAndamento: boolean; musculos: { musculo: string; feito: { total: number }; planejado: { total: number } | null }[] }[];
    };

    it.each(["0", "27", "abc", ""])("responde 400 para semanas=%j", async (q) => {
      const { pedir } = montar();
      const r = await pedir(`/api/volume/historico?semanas=${q}`);
      expect(r.status).toBe(400);
      expect(await r.json()).toEqual({ erro: "semanas deve ser um inteiro de 1 a 26." });
    });

    it("responde 409 sem ciclo", async () => {
      const { pedir } = montar({ cicloAtual: async () => null });
      expect((await pedir("/api/volume/historico")).status).toBe(409);
    });

    it("sem parâmetro, 12 semanas até a atual, com deload e planejado null antes do ciclo", async () => {
      const { pedir, seriesEntre, deloads } = repoVolume();
      const r = await pedir("/api/volume/historico");
      expect(r.status).toBe(200);
      expect(seriesEntre).toHaveBeenCalledWith(USUARIO, "2026-09-28", "2026-12-20");
      expect(deloads).toHaveBeenCalledWith(USUARIO);
      const corpo = (await r.json()) as Corpo;
      expect(corpo.semanas.map((s) => s.inicio)).toHaveLength(12);
      const atual = corpo.semanas.at(-1)!;
      expect(atual).toMatchObject({ inicio: "2026-12-14", emAndamento: true, deload: false });
      expect(corpo.semanas.find((s) => s.inicio === "2026-12-07")!.deload).toBe(true);
      // O ciclo começa em 14/12: as semanas anteriores não têm planejado.
      expect(corpo.semanas.find((s) => s.inicio === "2026-12-07")!.musculos[0]!.planejado).toBeNull();
      expect(atual.musculos.find((m) => m.musculo === "quadriceps")!.planejado).toEqual({ diretas: 3, indiretas: 0, total: 3 });
    });

    it("conta só as séries do usuário logado", async () => {
      const quad = (c: Corpo) => c.semanas.at(-1)!.musculos.find((m) => m.musculo === "quadriceps")!.feito.total;
      const meu = repoVolume(USUARIO);
      expect(quad((await (await meu.pedir("/api/volume/historico?semanas=2")).json()) as Corpo)).toBe(1);
      const outro = repoVolume(99);
      expect(quad((await (await outro.pedir("/api/volume/historico?semanas=2")).json()) as Corpo)).toBe(2);
      expect(outro.seriesEntre).toHaveBeenCalledWith(99, "2026-12-07", "2026-12-20");
    });
  });

  it("POST /finalizar conta o que falta pela meta reduzida da semana da sessão", async () => {
    const base = {
      sessaoDoUsuario: async () => sessao({ id: 1, treinoId: 2, data: "2026-12-15" }),
      itensDoTreino: async () => [item({ id: 1, treinoId: 2, series: 3 })],
      opcoesDoTreino: async () => [opcao()],
      seriesDasSessoes: async () => [],
      finalizarSessao: async () => sessao({ id: 1, treinoId: 2, data: "2026-12-15", finalizadaEm: "2026-12-17 20:00:00" }),
      catalogo,
    };
    const comDeload = montar({ ...base, deloads: async () => ["2026-12-14"] });
    expect(await (await comDeload.pedir("/api/sessoes/1/finalizar", { method: "POST" })).json()).toMatchObject({ faltam: 2 });
    const semDeload = montar({ ...base, deloads: async () => ["2026-12-21"] });
    expect(await (await semDeload.pedir("/api/sessoes/1/finalizar", { method: "POST" })).json()).toMatchObject({ faltam: 3 });
  });

  it("DELETE responde 400 com a sessão finalizada", async () => {
    const { pedir } = montar({ sessaoDoUsuario: async () => sessao({ finalizadaEm: "2026-12-17 20:00:00" }) });
    expect((await pedir("/api/sessoes/1/series/2", { method: "DELETE" })).status).toBe(400);
  });

  describe("atividades", () => {
    it("GET usa os últimos 30 dias até hoje (data local) e monta o ritmo", async () => {
      const atividadesEntre = vi.fn(async () => [linhaAtividade()]);
      const { pedir } = montar({ atividadesEntre });
      const r = await pedir("/api/atividades");
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({
        atividades: [
          { id: 3, tipo: "corrida", data: "2026-12-16", duracaoMin: 28, distanciaKm: 5.2, esforco: null, observacao: null, ritmoSegKm: 323 },
        ],
      });
      expect(atividadesEntre).toHaveBeenCalledWith(USUARIO, "2026-11-18", "2026-12-17");
    });

    it("GET responde 400 com data inválida ou intervalo longo demais", async () => {
      const { pedir } = montar();
      const r = await pedir("/api/atividades?de=2026-13-01");
      expect(r.status).toBe(400);
      expect(await r.json()).toEqual({ erro: "de deve ser uma data AAAA-MM-DD." });
      expect((await pedir("/api/atividades?de=2025-01-01&ate=2026-12-17")).status).toBe(400);
    });

    it("POST cria para o usuário logado e responde 201", async () => {
      const criarAtividade = vi.fn(async (_u: number, d: Omit<LinhaAtividade, "id" | "criadoEm">) =>
        linhaAtividade({ ...d, id: 12 }),
      );
      const { pedir, json } = montar({ criarAtividade });
      const r = await pedir("/api/atividades", json("POST", { tipo: "futebol", data: "2026-12-15", duracaoMin: 90, esforco: 8 }));
      expect(r.status).toBe(201);
      expect(await r.json()).toMatchObject({ id: 12, tipo: "futebol", distanciaKm: null, ritmoSegKm: null });
      expect(criarAtividade).toHaveBeenCalledWith(USUARIO, {
        tipo: "futebol",
        data: "2026-12-15",
        duracaoMin: 90,
        distanciaKm: null,
        esforco: 8,
        observacao: null,
      });
    });

    it.each([
      [{ tipo: "corrida", data: "2026-12-18", duracaoMin: 28 }, "A data não pode ser no futuro."],
      [{ tipo: "futebol", duracaoMin: 90, distanciaKm: 6 }, "O futebol não tem distância."],
      [{ tipo: "corrida", duracaoMin: 0 }, "A duração deve ser um número inteiro de 1 a 600 minutos."],
    ])("POST %j responde 400 em português, sem gravar", async (corpo, erro) => {
      const criarAtividade = vi.fn();
      const { pedir, json } = montar({ criarAtividade });
      const r = await pedir("/api/atividades", json("POST", corpo));
      expect(r.status).toBe(400);
      expect(await r.json()).toEqual({ erro });
      expect(criarAtividade).not.toHaveBeenCalled();
    });

    it("PATCH grava o resultado completo", async () => {
      const atualizarAtividade = vi.fn(async (_u: number, id: number, d: Omit<LinhaAtividade, "id" | "criadoEm">) =>
        linhaAtividade({ ...d, id }),
      );
      const { pedir, json } = montar({ atividade: async () => linhaAtividade(), atualizarAtividade });
      const r = await pedir("/api/atividades/3", json("PATCH", { data: "2026-12-14" }));
      expect(r.status).toBe(200);
      expect(atualizarAtividade).toHaveBeenCalledWith(USUARIO, 3, {
        tipo: "corrida",
        data: "2026-12-14",
        duracaoMin: 28,
        distanciaKm: 5.2,
        esforco: null,
        observacao: null,
      });
    });

    it("PATCH para futebol numa corrida com distância responde 400 sem gravar", async () => {
      const atualizarAtividade = vi.fn();
      const { pedir, json } = montar({ atividade: async () => linhaAtividade(), atualizarAtividade });
      const r = await pedir("/api/atividades/3", json("PATCH", { tipo: "futebol" }));
      expect(r.status).toBe(400);
      expect(await r.json()).toEqual({ erro: "O futebol não tem distância." });
      expect(atualizarAtividade).not.toHaveBeenCalled();
    });

    it("DELETE responde 204", async () => {
      const apagarAtividade = vi.fn(async () => true);
      const { pedir } = montar({ apagarAtividade });
      const r = await pedir("/api/atividades/3", { method: "DELETE" });
      expect(r.status).toBe(204);
      expect(apagarAtividade).toHaveBeenCalledWith(USUARIO, 3);
    });

    describe("atividade de outro usuário responde 404", () => {
      // O repositório filtra por usuario_id: para outro usuário, a atividade não existe.
      it("PATCH", async () => {
        const atividade = vi.fn(async () => null);
        const { pedir, json } = montar({ atividade });
        expect((await pedir("/api/atividades/9", json("PATCH", { duracaoMin: 30 }))).status).toBe(404);
        expect(atividade).toHaveBeenCalledWith(USUARIO, 9);
      });

      it("DELETE", async () => {
        const apagarAtividade = vi.fn(async () => false);
        const { pedir } = montar({ apagarAtividade });
        expect((await pedir("/api/atividades/9", { method: "DELETE" })).status).toBe(404);
        expect(apagarAtividade).toHaveBeenCalledWith(USUARIO, 9);
      });

      it("id inválido", async () => {
        const { pedir, json } = montar();
        expect((await pedir("/api/atividades/abc", json("PATCH", { duracaoMin: 30 }))).status).toBe(404);
      });
    });
  });

  describe("avaliações", () => {
    const OUTRO = 8;
    const conflitoD1 = () =>
      new Error("Failed query", {
        cause: new Error("D1_ERROR: UNIQUE constraint failed: avaliacao.usuario_id, avaliacao.data: SQLITE_CONSTRAINT"),
      });

    /** Avaliações em memória, separadas por usuário como o repositório real (que filtra por usuario_id). */
    function emMemoria() {
      type Gravada = LinhaAvaliacao & { usuarioId: number };
      const banco: Gravada[] = [];
      let proximo = 1;
      const copia = ({ usuarioId: _, ...l }: Gravada): LinhaAvaliacao => structuredClone(l);
      const doUsuario = (u: number, id: number) => banco.find((a) => a.id === id && a.usuarioId === u);
      const dataUsada = (u: number, data: string, menos?: number) =>
        banco.some((a) => a.usuarioId === u && a.data === data && a.id !== menos);
      const repo: Partial<Repositorio> = {
        avaliacoes: async (u) => banco.filter((a) => a.usuarioId === u).map(copia),
        avaliacao: async (u, id) => {
          const a = doUsuario(u, id);
          return a ? copia(a) : null;
        },
        criarAvaliacao: async (u, dados) => {
          if (dataUsada(u, dados.data)) throw conflitoD1();
          const a = { ...structuredClone(dados), id: proximo++, usuarioId: u, criadoEm: "2026-12-17 18:00:00" };
          banco.push(a);
          return copia(a);
        },
        substituirAvaliacao: async (u, id, dados) => {
          const a = doUsuario(u, id);
          if (!a) return null;
          if (dataUsada(u, dados.data, id)) throw conflitoD1();
          Object.assign(a, structuredClone(dados));
          return copia(a);
        },
        apagarAvaliacao: async (u, id) => {
          const i = banco.findIndex((a) => a.id === id && a.usuarioId === u);
          if (i < 0) return false;
          banco.splice(i, 1);
          return true;
        },
      };
      return { banco, repo };
    }

    const corpo = (p: Record<string, unknown> = {}) => ({
      data: "2026-11-01",
      pesoKg: 83,
      medidas: [
        { ponto: "triceps", valor: 14 },
        { ponto: "abdominal", valor: 24 },
        { ponto: "coxa", valor: 20 },
        { ponto: "cintura", valor: 86 },
      ],
      ...p,
    });

    it("cria, lista com a comparação pela data e só com as dobras em comum", async () => {
      const { repo } = emMemoria();
      const { pedir, json } = montar(repo);
      // A mais recente é lançada primeiro: a comparação é pela data, não pela criação.
      const r1 = await pedir(
        "/api/avaliacoes",
        json("POST", {
          data: "2026-12-15",
          pesoKg: 82.4,
          observacao: " mesmo avaliador ",
          medidas: [
            { ponto: "cintura", valor: 84.5 },
            { ponto: "triceps", valor: 13 },
          ],
        }),
      );
      expect(r1.status).toBe(201);
      expect(await r1.json()).toMatchObject({ data: "2026-12-15", observacao: "mesmo avaliador", comparacao: null });

      const r2 = await pedir("/api/avaliacoes", json("POST", corpo()));
      expect(r2.status).toBe(201);
      expect(await r2.json()).toMatchObject({ data: "2026-11-01", comparacao: null });

      const lista = (await (await pedir("/api/avaliacoes")).json()) as { avaliacoes: { data: string; comparacao: unknown }[] };
      expect(lista.avaliacoes.map((a) => a.data)).toEqual(["2026-12-15", "2026-11-01"]);
      expect(lista.avaliacoes[0]!.comparacao).toMatchObject({
        somaDobras: { atual: 13, anterior: 14, pontos: 1 },
        diferencas: [
          { ponto: "triceps", valor: -1 },
          { ponto: "cintura", valor: -1.5 },
        ],
        diferencaPeso: -0.6,
      });
    });

    it("POST responde 400 para validação e 409 para data já usada", async () => {
      const { repo } = emMemoria();
      const { pedir, json } = montar(repo);
      const invalido = await pedir("/api/avaliacoes", json("POST", corpo({ medidas: [{ ponto: "triceps", valor: 81 }] })));
      expect(invalido.status).toBe(400);
      expect(await invalido.json()).toEqual({ erro: "A dobra Tríceps deve ficar entre 1 e 80 mm." });
      expect((await pedir("/api/avaliacoes", json("POST", corpo({ data: "2026-12-18" })))).status).toBe(400);
      expect((await pedir("/api/avaliacoes", json("POST", { data: "2026-11-01" }))).status).toBe(400);

      expect((await pedir("/api/avaliacoes", json("POST", corpo()))).status).toBe(201);
      const repetida = await pedir("/api/avaliacoes", json("POST", corpo({ pesoKg: 80 })));
      expect(repetida.status).toBe(409);
      expect(await repetida.json()).toEqual({ erro: "Já existe uma avaliação nesta data." });
    });

    it("PUT substitui tudo, com 400, 404 e 409", async () => {
      const { repo, banco } = emMemoria();
      const { pedir, json } = montar(repo);
      await pedir("/api/avaliacoes", json("POST", corpo()));
      await pedir("/api/avaliacoes", json("POST", corpo({ data: "2026-12-01" })));

      const r = await pedir(
        "/api/avaliacoes/1",
        json("PUT", { data: "2026-10-30", medidas: [{ ponto: "peitoral", valor: 9 }] }),
      );
      expect(r.status).toBe(200);
      expect(await r.json()).toMatchObject({ id: 1, data: "2026-10-30", pesoKg: null, medidas: [{ ponto: "peitoral" }] });
      expect(banco[0]!.medidas).toEqual([{ ponto: "peitoral", valor: 9 }]);

      expect((await pedir("/api/avaliacoes/1", json("PUT", { data: "2026-10-30" }))).status).toBe(400);
      expect((await pedir("/api/avaliacoes/1", json("PUT", corpo({ data: "2026-12-01" })))).status).toBe(409);
      expect((await pedir("/api/avaliacoes/99", json("PUT", corpo()))).status).toBe(404);
      expect((await pedir("/api/avaliacoes/abc", json("PUT", corpo()))).status).toBe(404);
    });

    it("DELETE apaga a avaliação com as medidas e responde 204, ou 404", async () => {
      const { repo, banco } = emMemoria();
      const { pedir, json } = montar(repo);
      await pedir("/api/avaliacoes", json("POST", corpo()));
      expect((await pedir("/api/avaliacoes/1", { method: "DELETE" })).status).toBe(204);
      expect(banco).toEqual([]);
      expect(await (await pedir("/api/avaliacoes")).json()).toEqual({ avaliacoes: [] });
      expect((await pedir("/api/avaliacoes/1", { method: "DELETE" })).status).toBe(404);
    });

    it("um usuário não lê, edita nem apaga a avaliação de outro", async () => {
      const { repo, banco } = emMemoria();
      const dono = montar(repo);
      const outro = montar(repo, OUTRO);
      await dono.pedir("/api/avaliacoes", dono.json("POST", corpo()));

      expect(await (await outro.pedir("/api/avaliacoes")).json()).toEqual({ avaliacoes: [] });
      expect((await outro.pedir("/api/avaliacoes/1", outro.json("PUT", corpo({ pesoKg: 70 })))).status).toBe(404);
      expect((await outro.pedir("/api/avaliacoes/1", { method: "DELETE" })).status).toBe(404);
      // A mesma data é livre para o outro usuário: o índice único é por usuário.
      expect((await outro.pedir("/api/avaliacoes", outro.json("POST", corpo({ pesoKg: 60 })))).status).toBe(201);

      expect(banco.find((a) => a.id === 1)).toMatchObject({ usuarioId: USUARIO, pesoKg: 83 });
      const doDono = (await (await dono.pedir("/api/avaliacoes")).json()) as { avaliacoes: { id: number; pesoKg: number }[] };
      expect(doDono.avaliacoes).toEqual([expect.objectContaining({ id: 1, pesoKg: 83 })]);
    });
  });
});
