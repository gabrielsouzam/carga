import { describe, expect, it } from "vitest";
import type { AtividadeResposta } from "../worker/api/tipos";
import {
  corpoDoPatch,
  corpoDoRascunho,
  diaFeito,
  diaSemMusculacao,
  lerDecimal,
  linhaListaAtividade,
  passoEsforco,
  rascunhoInicial,
  resumoAtividade,
  rotuloDiaSemTreino,
  rotuloRegistrar,
  tituloDia,
} from "./estado-atividade";

const corrida = (p: Partial<AtividadeResposta> = {}): AtividadeResposta => ({
  id: 1,
  tipo: "corrida",
  data: "2026-12-16",
  duracaoMin: 28,
  distanciaKm: 5.2,
  esforco: 6,
  observacao: null,
  ritmoSegKm: 323,
  ...p,
});
const futebol = (p: Partial<AtividadeResposta> = {}): AtividadeResposta =>
  corrida({ id: 2, tipo: "futebol", data: "2026-12-17", duracaoMin: 90, distanciaKm: null, ritmoSegKm: null, ...p });

describe("textos", () => {
  it("resumo para a tela Hoje", () => {
    expect(resumoAtividade(corrida())).toBe("Corrida · 5,2 km · 28 min · 5:23/km");
    expect(resumoAtividade(corrida({ distanciaKm: null, ritmoSegKm: null }))).toBe("Corrida · 28 min");
    expect(resumoAtividade(futebol())).toBe("Futebol · 1 h 30 min");
  });

  it("linha da lista, com data curta, tipo, duração, distância e ritmo", () => {
    expect(linhaListaAtividade(corrida())).toEqual({ data: "Qua, 16 dez", texto: "Corrida · 28 min · 5,2 km · 5:23/km" });
    expect(linhaListaAtividade(futebol())).toEqual({ data: "Qui, 17 dez", texto: "Futebol · 1 h 30 min" });
  });

  it("título e botão do dia", () => {
    expect(tituloDia("corrida")).toBe("Dia de corrida");
    expect(tituloDia("futebol")).toBe("Dia de futebol");
    expect(rotuloRegistrar("corrida")).toBe("Registrar corrida");
    expect(rotuloRegistrar("futebol")).toBe("Registrar futebol");
  });

  it("rótulo dos dias sem musculação na faixa", () => {
    expect(rotuloDiaSemTreino("2026-12-16")).toBe("Corrida");
    expect(rotuloDiaSemTreino("2026-12-17")).toBe("Futebol");
    expect(rotuloDiaSemTreino("2026-12-20")).toBe("Folga");
    expect(rotuloDiaSemTreino("2026-12-15")).toBeNull();
  });
});

describe("diaFeito", () => {
  const dados = { diasFeitos: ["2026-12-14"], atividadesDaSemana: [corrida()] };

  it("marca musculação e atividade", () => {
    expect(diaFeito("2026-12-14", dados)).toBe(true);
    expect(diaFeito("2026-12-16", dados)).toBe(true);
    expect(diaFeito("2026-12-15", dados)).toBe(false);
  });
});

describe("diaSemMusculacao", () => {
  it("quarta sem registro pede a corrida", () => {
    expect(diaSemMusculacao({ data: "2026-12-16", atividadesDaSemana: [] })).toEqual({
      planejada: "corrida",
      registrada: null,
    });
  });

  it("acha a atividade do tipo planejado registrada hoje, a mais recente", () => {
    const nova = corrida({ id: 9 });
    const r = diaSemMusculacao({ data: "2026-12-16", atividadesDaSemana: [futebol({ data: "2026-12-16" }), nova, corrida()] });
    expect(r).toEqual({ planejada: "corrida", registrada: nova });
  });

  it("não usa a atividade de outro dia", () => {
    expect(diaSemMusculacao({ data: "2026-12-17", atividadesDaSemana: [corrida()] })?.registrada).toBeNull();
  });

  it("domingo é descanso e dia de musculação é null", () => {
    expect(diaSemMusculacao({ data: "2026-12-20", atividadesDaSemana: [] })).toEqual({ planejada: "descanso", registrada: null });
    expect(diaSemMusculacao({ data: "2026-12-15", atividadesDaSemana: [] })).toBeNull();
  });
});

describe("formulário", () => {
  it("rascunho novo começa hoje, vazio", () => {
    expect(rascunhoInicial({ hoje: "2026-12-19", tipo: "futebol" })).toEqual({
      tipo: "futebol",
      data: "2026-12-19",
      duracao: "",
      distancia: "",
      esforco: null,
      observacao: "",
    });
  });

  it("rascunho de edição mostra a distância com vírgula", () => {
    expect(rascunhoInicial({ hoje: "2026-12-19", atividade: corrida({ observacao: "Calor" }) })).toEqual({
      tipo: "corrida",
      data: "2026-12-16",
      duracao: "28",
      distancia: "5,2",
      esforco: 6,
      observacao: "Calor",
    });
  });

  it.each([
    ["5,2", 5.2],
    ["5.25", 5.25],
    [" 10 ", 10],
    ["", null],
  ])("lerDecimal(%j) = %s", (texto, n) => {
    expect(lerDecimal(texto)).toBe(n);
  });

  it("lerDecimal de texto inválido é NaN", () => {
    expect(lerDecimal("5,2km")).toBeNaN();
    expect(lerDecimal("-3")).toBeNaN();
  });

  const rascunho = rascunhoInicial({ hoje: "2026-12-19", atividade: corrida() });

  it("monta o corpo com vírgula e observação aparada", () => {
    expect(corpoDoRascunho({ ...rascunho, distancia: "7,5", observacao: "  ok  " })).toEqual({
      ok: true,
      corpo: { tipo: "corrida", data: "2026-12-16", duracaoMin: 28, distanciaKm: 7.5, esforco: 6, observacao: "ok" },
    });
  });

  it("no futebol a distância vai nula, mesmo com texto no campo", () => {
    expect(corpoDoRascunho({ ...rascunho, tipo: "futebol" })).toMatchObject({ ok: true, corpo: { distanciaKm: null } });
  });

  it("recusa duração vazia, inválida ou fracionada, e distância ilegível", () => {
    expect(corpoDoRascunho({ ...rascunho, duracao: "" })).toEqual({ ok: false, erro: "Informe a duração em minutos." });
    expect(corpoDoRascunho({ ...rascunho, duracao: "meia hora" })).toEqual({
      ok: false,
      erro: "Duração inválida. Use só números, como 45.",
    });
    expect(corpoDoRascunho({ ...rascunho, duracao: "28,5" })).toEqual({ ok: false, erro: "A duração é em minutos inteiros." });
    expect(corpoDoRascunho({ ...rascunho, distancia: "5 km" })).toEqual({
      ok: false,
      erro: "Distância inválida. Use números, como 5,2.",
    });
  });

  it("o patch manda só o que mudou", () => {
    const r = corpoDoRascunho({ ...rascunho, data: "2026-12-15" });
    expect(r.ok && corpoDoPatch(corrida(), r.corpo)).toEqual({ data: "2026-12-15" });
    const igual = corpoDoRascunho(rascunho);
    expect(igual.ok && corpoDoPatch(corrida(), igual.corpo)).toEqual({});
  });

  it("trocar para futebol manda a distância nula", () => {
    const r = corpoDoRascunho({ ...rascunho, tipo: "futebol" });
    expect(r.ok && corpoDoPatch(corrida(), r.corpo)).toEqual({ tipo: "futebol", distanciaKm: null });
    const semDistancia = corrida({ distanciaKm: null, ritmoSegKm: null });
    const r2 = corpoDoRascunho({ ...rascunhoInicial({ hoje: "2026-12-19", atividade: semDistancia }), tipo: "futebol" });
    expect(r2.ok && corpoDoPatch(semDistancia, r2.corpo)).toEqual({ tipo: "futebol", distanciaKm: null });
  });

  it("esforço: vazio começa em 5 e fica de 0 a 10", () => {
    expect(passoEsforco(null, 1)).toBe(5);
    expect(passoEsforco(null, -1)).toBe(5);
    expect(passoEsforco(10, 1)).toBe(10);
    expect(passoEsforco(0, -1)).toBe(0);
    expect(passoEsforco(6, -1)).toBe(5);
  });
});
