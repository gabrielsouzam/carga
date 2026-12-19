import { describe, expect, it } from "vitest";
import type { RespostaHoje } from "../worker/api/tipos";
import { estadoHoje } from "./estado-hoje";

const base: RespostaHoje = {
  data: "2026-12-15",
  semana: 1,
  adaptacao: true,
  treinoDoDia: 2,
  treinos: [],
  sessaoAberta: null,
  finalizadasHoje: [],
  feitosNaSemana: [],
  atividadesDaSemana: [],
  deload: { semanaAtual: false, proximaSemana: false, seriesNaSemana: false, aviso: null },
  lembreteMedidas: null,
};
const aberta = (treinoId: number, data = "2026-12-15") => ({ id: 5, treinoId, treinoNome: "x", data, series: 1 });

describe("estadoHoje", () => {
  it("começa o treino do dia", () => {
    expect(estadoHoje(base, null)).toEqual({ treinoId: 2, botao: "comecar", aviso: null });
  });

  it("continua a sessão aberta de hoje, mesmo de outro treino", () => {
    const e = estadoHoje({ ...base, sessaoAberta: aberta(3) }, null);
    expect(e).toEqual({ treinoId: 3, botao: "continuar", aviso: null });
  });

  it("mostra 'ver treino de hoje' depois de finalizar", () => {
    expect(estadoHoje({ ...base, finalizadasHoje: [2] }, null)).toMatchObject({ treinoId: 2, botao: "ver" });
  });

  it("avisa da sessão aberta de outro dia e não a continua", () => {
    const e = estadoHoje({ ...base, sessaoAberta: aberta(2, "2026-12-14") }, null);
    expect(e).toMatchObject({ treinoId: 2, botao: "comecar", aviso: { id: 5 } });
  });

  it("avisa quando o treino escolhido não é o da sessão aberta", () => {
    const e = estadoHoje({ ...base, sessaoAberta: aberta(2) }, 4);
    expect(e).toMatchObject({ treinoId: 4, botao: "comecar", aviso: { treinoId: 2 } });
  });

  it("dia sem musculação não tem treino até escolher", () => {
    expect(estadoHoje({ ...base, treinoDoDia: null }, null).treinoId).toBeNull();
    expect(estadoHoje({ ...base, treinoDoDia: null }, 3).treinoId).toBe(3);
  });
});
