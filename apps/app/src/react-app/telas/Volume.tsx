import type { Musculo } from "@carga/domain";
import { useCallback, useEffect, useState } from "react";
import type { RespostaHistoricoVolume, RespostaVolume } from "../../worker/api/tipos";
import { pedir } from "../api";
import { anotacaoVolume } from "../estado-deload";
import {
  TEXTO_SEMANA_VAZIA,
  barraVolume,
  graficoVolume,
  intervaloSemana,
  navegacaoSemana,
  opcoesMusculo,
  semanaVazia,
  textoDiretasIndiretas,
  textoVolume,
  volumeVisivel,
} from "../estado-volume";
import { BotaoVoltar } from "./BotaoVoltar";
import { Grafico } from "./Grafico";
import { IconeAvancar, IconeVoltar } from "./icones";
import { Esqueleto } from "./Esqueleto";

/** Séries por músculo na semana (direta 1, indireta 0,5) contra o planejado do ciclo. */
export function Volume({ voltar }: { voltar: () => void }) {
  // null = semana de hoje (a API decide qual é).
  const [semana, setSemana] = useState<string | null>(null);
  const [dados, setDados] = useState<RespostaVolume | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async (s: string | null) => {
    setErro(null);
    const r = await pedir<RespostaVolume>("GET", s ? `/volume?semana=${s}` : "/volume");
    if (r.ok) setDados(r.dados);
    else setErro(r.erro);
  }, []);

  useEffect(() => {
    void carregar(semana);
  }, [carregar, semana]);

  // O gráfico das últimas 12 semanas carrega uma vez e não segue as setas.
  const [historico, setHistorico] = useState<RespostaHistoricoVolume | null>(null);
  const [musculo, setMusculo] = useState<Musculo | null>(null);
  useEffect(() => {
    void pedir<RespostaHistoricoVolume>("GET", "/volume/historico?semanas=12").then((r) => {
      if (r.ok) setHistorico(r.dados);
    });
  }, []);
  const opcoes = historico ? opcoesMusculo(historico) : [];
  const escolhido = opcoes.find((o) => o.musculo === musculo) ?? opcoes[0];
  const pontosGrafico = historico && escolhido ? graficoVolume(historico, escolhido.musculo) : null;

  const nav = dados ? navegacaoSemana(dados.inicio, dados.inicioSemanaAtual) : null;

  return (
    <main className="tela treino volume">
      <BotaoVoltar rotulo="Hoje" voltar={voltar} />
      <header className="topo-treino">
        <h1>Volume da semana</h1>
        <div className="navegacao-semana">
          <button
            className="botao-seta"
            aria-label="Semana anterior"
            disabled={!nav}
            onClick={() => nav && setSemana(nav.anterior)}
          >
            <IconeVoltar />
          </button>
          <p className="intervalo">{dados ? intervaloSemana(dados.inicio) : " "}</p>
          <button
            className="botao-seta"
            aria-label="Semana seguinte"
            disabled={!nav?.seguinte}
            onClick={() => nav?.seguinte && setSemana(nav.seguinte)}
          >
            <IconeAvancar />
          </button>
        </div>
      </header>

      {erro ? (
        <div className="historico-estado">
          <p className="erro">{erro}</p>
          <button className="botao-secundario" onClick={() => void carregar(semana)}>
            Tentar de novo
          </button>
        </div>
      ) : !dados ? (
        <Esqueleto linhas={5} />
      ) : (
        <>
          {anotacaoVolume(dados) && <p className="nota anotacao-volume">{anotacaoVolume(dados)}</p>}
          {semanaVazia(dados) && <p className="historico-estado historico-vazio">{TEXTO_SEMANA_VAZIA}</p>}
          <ol className="lista-volume" aria-label="Volume por músculo">
            {dados.musculos.map((m) => {
              const barra = barraVolume(m.feito.total, m.planejado.total);
              return (
                <li key={m.musculo}>
                  <div className="linha-volume">
                    <span className="nome">{m.nome}</span>
                    <span className="numeros">{textoVolume(m.feito, m.planejado)}</span>
                  </div>
                  <div className="barra-volume" aria-hidden="true">
                    <span className="destaque" style={{ width: `${barra.destaque * 100}%` }} />
                    <span className="excedente" style={{ width: `${barra.excedente * 100}%` }} />
                  </div>
                  <p className="detalhe-volume">{textoDiretasIndiretas(m.feito)}</p>
                </li>
              );
            })}
          </ol>

          {pontosGrafico && escolhido && (
            <section aria-label="Últimas 12 semanas">
              <h2 className="titulo-secao">Últimas 12 semanas</h2>
              <select
                className="escolha-grafico"
                aria-label="Músculo do gráfico"
                value={escolhido.musculo}
                onChange={(ev) => setMusculo(ev.target.value as Musculo)}
              >
                {opcoes.map((o) => (
                  <option key={o.musculo} value={o.musculo}>
                    {o.nome}
                  </option>
                ))}
              </select>
              <Grafico
                key={escolhido.musculo}
                modo="barras"
                pontos={pontosGrafico}
                rotuloEixo="Séries feitas por semana; a linha fina é o planejado"
                visivel={volumeVisivel(pontosGrafico)}
              />
            </section>
          )}
        </>
      )}
    </main>
  );
}
