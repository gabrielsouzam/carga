import { useCallback, useEffect, useState } from "react";
import type { EntradaHistorico, ItemDoTreino, RespostaHistorico } from "../../worker/api/tipos";
import { pedir } from "../api";
import {
  type Filtro,
  TEXTO_ESCOLHA_VARIACAO,
  TEXTO_VAZIO,
  chipsHistorico,
  exercicioDoGrafico,
  filtrarHistorico,
  filtroInicial,
  graficoCarga,
  linhasHistorico,
  mostrarVariacao,
  nomeDoItem,
  seloHistorico,
  textoData,
} from "../estado-historico";
import { graficoVisivel } from "../estado-grafico";
import { rotuloCarga } from "../estado-registro";
import { BotaoVoltar } from "./BotaoVoltar";
import { Grafico } from "./Grafico";
import { IconeDescer, IconeSubir } from "./icones";
import { Esqueleto } from "./Esqueleto";

type Props = {
  item: ItemDoTreino;
  /** A variação mostrada no Registro. */
  exercicioId: number;
  voltar: () => void;
};

/** Histórico do item: as sessões de todas as variações, filtradas aqui. */
export function Historico({ item, exercicioId, voltar }: Props) {
  const [entradas, setEntradas] = useState<EntradaHistorico[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>(() => filtroInicial(item, exercicioId));
  const ids = item.opcoes.map((o) => o.exercicioId).join(",");

  const carregar = useCallback(async () => {
    setErro(null);
    const r = await pedir<RespostaHistorico>("GET", `/historico?exercicios=${ids}`);
    if (r.ok) setEntradas(r.dados.entradas);
    else setErro(r.erro);
  }, [ids]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const chips = chipsHistorico(item);
  const lista = entradas && filtrarHistorico(entradas, filtro);
  const comVariacao = mostrarVariacao(item, filtro);
  const exercicioGrafico = exercicioDoGrafico(item, filtro);
  const grafico = entradas && exercicioGrafico !== null ? graficoCarga(entradas, exercicioGrafico) : null;

  return (
    <main className="tela historico">
      <BotaoVoltar rotulo="Registro" voltar={voltar} />
      <header className="topo-treino">
        <h1>Histórico</h1>
        <p className="secundario">{nomeDoItem(item)}</p>
      </header>

      {chips && (
        <div className="variacoes filtro-historico" role="group" aria-label="Filtrar por variação">
          {chips.map((c) => (
            <button key={String(c.filtro)} aria-pressed={c.filtro === filtro} onClick={() => setFiltro(c.filtro)}>
              {c.rotulo}
            </button>
          ))}
        </div>
      )}

      {erro && !entradas ? (
        <div className="historico-estado">
          <p className="erro">{erro}</p>
          <button className="botao-secundario" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </div>
      ) : !lista ? (
        <Esqueleto linhas={5} />
      ) : lista.length === 0 ? (
        <p className="historico-estado historico-vazio">{TEXTO_VAZIO}</p>
      ) : (
        <>
          {grafico ? (
            <Grafico
              key={exercicioGrafico}
              pontos={grafico.pontos}
              rotuloEixo={grafico.rotuloEixo}
              visivel={graficoVisivel(grafico.pontos)}
            />
          ) : (
            <p className="grafico-vazio grafico">{TEXTO_ESCOLHA_VARIACAO}</p>
          )}
          <ol className="lista-historico">
            {lista.map((e) => {
              const selo = seloHistorico(e);
              return (
                <li key={`${e.sessaoId}:${e.exercicioId}`} className={e.subiu ? "subiu" : undefined}>
                  <div className="historico-cabecalho">
                    <span className="historico-data">{textoData(e)}</span>
                    {comVariacao && <span className="secundario">{e.nomeCurto}</span>}
                  </div>
                  {selo && (
                    <p className={`selo${selo.direcao ? "" : " andamento"}`}>
                      {selo.direcao === "subir" && <IconeSubir tamanho={14} />}
                      {selo.direcao === "descer" && <IconeDescer tamanho={14} />}
                      {selo.texto}
                    </p>
                  )}
                  <table className="tabela-historico">
                    <thead>
                      <tr>
                        <th scope="col">Série</th>
                        <th scope="col">{rotuloCarga(e.tipoCarga)}</th>
                        <th scope="col">Reps</th>
                        <th scope="col">RIR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {linhasHistorico(e).map((l) => (
                        <tr key={l.chave}>
                          <th scope="row">{l.rotulo}</th>
                          <td>{l.carga}</td>
                          <td>{l.reps}</td>
                          <td>{l.rir}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {e.observacao && <p className="historico-observacao">{e.observacao}</p>}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </main>
  );
}
