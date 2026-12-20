import { dataLocal, somarDias } from "@carga/domain";
import { useCallback, useEffect, useState } from "react";
import type { AtividadeResposta, RespostaAtividades } from "../../worker/api/tipos";
import { pedir } from "../api";
import {
  DIAS_GRAFICO_RITMO,
  TEXTO_VAZIO_ATIVIDADES,
  graficoRitmo,
  linhaListaAtividade,
  ultimos30Dias,
} from "../estado-atividade";
import { PASSOS_SEGUNDOS, formatarMinSeg, graficoVisivel } from "../estado-grafico";
import { BotaoVoltar } from "./BotaoVoltar";
import { Grafico } from "./Grafico";
import { IconeAvancar } from "./icones";
import { Esqueleto } from "./Esqueleto";

type Props = {
  voltar: () => void;
  editar: (a: AtividadeResposta) => void;
  registrar: () => void;
};

/**
 * O gráfico do ritmo das corridas dos últimos 12 meses e a lista de corridas e futebóis dos
 * últimos 30 dias. Uma requisição só, com o intervalo do gráfico.
 */
export function Atividades({ voltar, editar, registrar }: Props) {
  const [todas, setTodas] = useState<AtividadeResposta[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const hoje = dataLocal(new Date());

  const carregar = useCallback(async () => {
    setErro(null);
    const de = somarDias(dataLocal(new Date()), -(DIAS_GRAFICO_RITMO - 1));
    const r = await pedir<RespostaAtividades>("GET", `/atividades?de=${de}`);
    if (r.ok) setTodas(r.dados.atividades);
    else setErro(r.erro);
  }, []);

  const lista = todas && ultimos30Dias(todas, hoje);
  const ritmo = todas ? graficoRitmo(todas) : [];

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <main className="tela treino">
      <BotaoVoltar rotulo="Hoje" voltar={voltar} />
      <header className="topo-treino">
        <h1>Atividades</h1>
        <p className="secundario">Corrida e futebol</p>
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
      ) : (
        <>
          <section aria-label="Ritmo da corrida">
            <h2 className="titulo-secao">Ritmo da corrida, 12 meses</h2>
            <Grafico
              pontos={ritmo}
              rotuloEixo="Ritmo (min:ss /km), menor é mais rápido"
              visivel={graficoVisivel(ritmo)}
              formatarY={formatarMinSeg}
              passos={PASSOS_SEGUNDOS}
            />
          </section>
          <h2 className="titulo-secao">Últimos 30 dias</h2>
          {lista.length === 0 ? (
            <p className="historico-estado historico-vazio">{TEXTO_VAZIO_ATIVIDADES}</p>
          ) : (
            <ol className="lista-treino" aria-label="Atividades">
              {lista.map((a) => {
                const l = linhaListaAtividade(a);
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
          )}
        </>
      )}

      <div className="espaco" />
      <div className="rodape">
        <button className="botao-principal" onClick={registrar}>
          Registrar atividade
        </button>
      </div>
    </main>
  );
}
