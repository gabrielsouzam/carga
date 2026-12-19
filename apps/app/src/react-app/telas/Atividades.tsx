import { useCallback, useEffect, useState } from "react";
import type { AtividadeResposta, RespostaAtividades } from "../../worker/api/tipos";
import { pedir } from "../api";
import { TEXTO_VAZIO_ATIVIDADES, linhaListaAtividade } from "../estado-atividade";
import { BotaoVoltar } from "./BotaoVoltar";
import { IconeAvancar } from "./icones";

type Props = {
  voltar: () => void;
  editar: (a: AtividadeResposta) => void;
  registrar: () => void;
};

/** Corridas e futebóis dos últimos 30 dias (o intervalo padrão da API). */
export function Atividades({ voltar, editar, registrar }: Props) {
  const [lista, setLista] = useState<AtividadeResposta[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setErro(null);
    const r = await pedir<RespostaAtividades>("GET", "/atividades");
    if (r.ok) setLista(r.dados.atividades);
    else setErro(r.erro);
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <main className="tela treino">
      <BotaoVoltar rotulo="Hoje" voltar={voltar} />
      <header className="topo-treino">
        <h1>Atividades</h1>
        <p className="secundario">Corrida e futebol, últimos 30 dias</p>
      </header>

      {erro && !lista ? (
        <div className="historico-estado">
          <p className="erro">{erro}</p>
          <button className="botao-secundario" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </div>
      ) : !lista ? (
        <p className="secundario historico-estado">Carregando…</p>
      ) : lista.length === 0 ? (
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

      <div className="espaco" />
      <div className="rodape">
        <button className="botao-principal" onClick={registrar}>
          Registrar atividade
        </button>
      </div>
    </main>
  );
}
