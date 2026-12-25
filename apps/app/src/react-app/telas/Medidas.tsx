import { useCallback, useEffect, useState } from "react";
import type { AvaliacaoResposta, RespostaAvaliacoes } from "../../worker/api/tipos";
import { pedir } from "../api";
import { TEXTO_POUCOS_REGISTROS, graficoVisivel } from "../estado-grafico";
import {
  type OpcaoGraficoMedidas,
  TEXTO_VAZIO_MEDIDAS,
  dataAvaliacao,
  graficoMedidas,
  linhaListaAvaliacao,
  linhasValores,
  opcoesGraficoMedidas,
  textoSomaDobras,
} from "../estado-medidas";
import { BotaoVoltar } from "./BotaoVoltar";
import { Grafico } from "./Grafico";
import { IconeAvancar } from "./icones";
import { Esqueleto } from "./Esqueleto";

type Props = {
  voltar: () => void;
  editar: (a: AvaliacaoResposta) => void;
  registrar: () => void;
};

/**
 * Dobras e circunferências: a última avaliação no topo, comparada com a anterior por data, e
 * a lista de avaliações. Diferenças em texto neutro, sem cor de melhora ou piora.
 */
export function Medidas({ voltar, editar, registrar }: Props) {
  const [lista, setLista] = useState<AvaliacaoResposta[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [escolha, setEscolha] = useState<OpcaoGraficoMedidas | null>(null);

  const carregar = useCallback(async () => {
    setErro(null);
    const r = await pedir<RespostaAvaliacoes>("GET", "/avaliacoes");
    if (r.ok) setLista(r.dados.avaliacoes);
    else setErro(r.erro);
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const ultima = lista?.[0];
  const soma = ultima ? textoSomaDobras(ultima) : null;
  const opcoes = lista ? opcoesGraficoMedidas(lista) : [];
  const opcao = opcoes.find((o) => o.valor === escolha) ?? opcoes[0];
  const grafico = lista && opcao ? graficoMedidas(lista, opcao.valor) : null;

  return (
    <main className="tela treino">
      <BotaoVoltar rotulo="Hoje" voltar={voltar} />
      <header className="topo-treino">
        <h1>Medidas</h1>
        <p className="secundario">Dobras e circunferências</p>
      </header>

      {erro && !lista ? (
        <div className="historico-estado">
          <p className="erro">{erro}</p>
          <button className="botao-secundario" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </div>
      ) : !lista ? (
        <Esqueleto linhas={5} />
      ) : !ultima ? (
        <p className="historico-estado historico-vazio">{TEXTO_VAZIO_MEDIDAS}</p>
      ) : (
        <>
          <section className="ultima-avaliacao" aria-label="Última avaliação">
            <p className="secundario">
              Última: {dataAvaliacao(ultima.data)}
              {/* A lista vem por data decrescente e a data é única: a segunda é a anterior. */}
              {ultima.comparacao && lista[1] ? `, comparada com ${dataAvaliacao(lista[1].data)}` : ""}
            </p>
            {soma && <p className="soma-dobras">{soma}</p>}
            <ul className="valores-avaliacao">
              {linhasValores(ultima).map((l) => (
                <li key={l.chave}>
                  <span className="nome">{l.nome}</span>
                  <span className="valor">{l.valor}</span>
                  <span className="diferenca">{l.diferenca ?? ""}</span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-label="Evolução">
            <h2 className="titulo-secao">Evolução</h2>
            {grafico && opcao ? (
              <>
                <select
                  className="escolha-grafico"
                  aria-label="Medida do gráfico"
                  value={opcao.valor}
                  onChange={(ev) => setEscolha(ev.target.value as OpcaoGraficoMedidas)}
                >
                  {opcoes.map((o) => (
                    <option key={o.valor} value={o.valor}>
                      {o.rotulo}
                    </option>
                  ))}
                </select>
                <Grafico
                  key={opcao.valor}
                  pontos={grafico.pontos}
                  rotuloEixo={grafico.rotuloEixo}
                  visivel={graficoVisivel(grafico.pontos)}
                  nota={grafico.nota}
                />
              </>
            ) : (
              <p className="grafico-vazio">{TEXTO_POUCOS_REGISTROS}</p>
            )}
          </section>

          <h2 className="titulo-secao">Avaliações</h2>
          <ol className="lista-treino" aria-label="Avaliações">
            {lista.map((a) => {
              const l = linhaListaAvaliacao(a);
              return (
                <li key={a.id}>
                  <button className="linha-atividade" onClick={() => editar(a)} aria-label={`${l.data}, ${l.texto}. Editar`}>
                    <span className="textos">
                      <span className="nome">{l.data}</span>
                      <span className="meta">{l.texto}</span>
                    </span>
                    <IconeAvancar />
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      )}

      <div className="espaco" />
      <div className="rodape">
        <button className="botao-principal" onClick={registrar}>
          Registrar medidas
        </button>
      </div>
    </main>
  );
}
