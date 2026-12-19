import { useCallback, useEffect, useState } from "react";
import type { RespostaVolume } from "../../worker/api/tipos";
import { pedir } from "../api";
import { anotacaoVolume } from "../estado-deload";
import {
  TEXTO_SEMANA_VAZIA,
  barraVolume,
  intervaloSemana,
  navegacaoSemana,
  semanaVazia,
  textoDiretasIndiretas,
  textoVolume,
} from "../estado-volume";
import { BotaoVoltar } from "./BotaoVoltar";
import { IconeAvancar, IconeVoltar } from "./icones";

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
        <p className="secundario historico-estado">Carregando…</p>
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
        </>
      )}
    </main>
  );
}
