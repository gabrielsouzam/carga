import { useCallback, useEffect, useState } from "react";
import type { RespostaFinalizar, RespostaTreino } from "../../worker/api/tipos";
import { pedir } from "../api";
import type { Rascunhos } from "../estado-registro";
import {
  type Escolhas,
  comSerie,
  progressoItem,
  resumoSessao,
  semSerie,
  textoFaltam,
  textoMeta,
  textoSugestaoLista,
  textoUltima,
  variacaoDoItem,
} from "../estado-treino";
import { BotaoVoltar } from "./BotaoVoltar";
import { IconeCheck, IconeDescer, IconeSubir } from "./icones";
import { Registro } from "./Registro";

type Props = { treinoId: number; voltar: () => void };

/**
 * Tela Treino. Guarda a resposta do GET /treinos/:id (a fonte da verdade da sessão), a
 * variação escolhida por item e os rascunhos do Registro, que fica dentro dela para
 * voltar à lista sem perder nada.
 */
export function Treino({ treinoId, voltar }: Props) {
  const [treino, setTreino] = useState<RespostaTreino | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [escolhas, setEscolhas] = useState<Escolhas>({});
  const [rascunhos, setRascunhos] = useState<Rascunhos>({});
  const [itemAberto, setItemAberto] = useState<number | null>(null);
  const [confirmandoFim, setConfirmandoFim] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    const r = await pedir<RespostaTreino>("GET", `/treinos/${treinoId}`);
    if (r.ok) {
      setTreino(r.dados);
      setErro(null);
    } else setErro(r.erro);
  }, [treinoId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  if (erro && !treino) {
    return (
      <main className="tela">
        <BotaoVoltar rotulo="Hoje" voltar={voltar} />
        <p className="secundario">{erro}</p>
        <div className="acoes">
          <button className="botao-secundario" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </div>
      </main>
    );
  }
  if (!treino) {
    return (
      <main className="tela">
        <p className="secundario">Carregando…</p>
      </main>
    );
  }

  const sessao = treino.sessaoAberta;
  const series = sessao?.series ?? [];
  const indiceAberto = treino.itens.findIndex((i) => i.id === itemAberto);

  if (sessao && indiceAberto >= 0) {
    const item = treino.itens[indiceAberto]!;
    const ultimo = indiceAberto === treino.itens.length - 1;
    return (
      <Registro
        key={item.id}
        treino={treino}
        sessaoId={sessao.id}
        item={item}
        posicao={indiceAberto + 1}
        escolhida={escolhas[item.id]}
        escolher={(exercicioId) => setEscolhas((e) => ({ ...e, [item.id]: exercicioId }))}
        rascunhos={rascunhos}
        setRascunhos={setRascunhos}
        aoGravar={(s) => setTreino((t) => t && comSerie(t, s))}
        aoApagar={(id) => setTreino((t) => t && semSerie(t, id))}
        recarregar={carregar}
        voltar={() => setItemAberto(null)}
        proximo={() => setItemAberto(ultimo ? null : treino.itens[indiceAberto + 1]!.id)}
        ultimo={ultimo}
      />
    );
  }

  const resumo = resumoSessao(treino, escolhas);
  const faltam = resumo.planejadas - resumo.registradas;

  async function finalizar() {
    if (!sessao) return;
    setOcupado(true);
    const r = await pedir<RespostaFinalizar>("POST", `/sessoes/${sessao.id}/finalizar`);
    setOcupado(false);
    if (r.ok) return voltar();
    setConfirmandoFim(false);
    setErro(r.erro);
  }

  return (
    <main className="tela treino">
      <BotaoVoltar rotulo="Hoje" voltar={voltar} />
      <header className="topo-treino">
        <h1>{treino.nome}</h1>
        <p className="secundario">
          {sessao ? "" : "Feito hoje · "}
          {treino.itens.length} exercícios · semana {treino.semana}
        </p>
      </header>

      <ol className="lista-treino" aria-label="Exercícios">
        {treino.itens.map((item, i) => {
          const op = variacaoDoItem(item, series, escolhas[item.id]);
          const sug = textoSugestaoLista(op);
          const prog = progressoItem(item, op, series);
          const conteudo = (
            <>
              <span className="numero">{i + 1}</span>
              <span className="textos">
                <span className="nome">{op.nome}</span>
                <span className="meta">{textoMeta(item.meta)}</span>
                {sug ? (
                  <span className="sugestao">
                    {op.sugestao?.direcao === "descer" ? <IconeDescer /> : <IconeSubir />}
                    {sug}
                  </span>
                ) : (
                  <span className="ultima">{textoUltima(op)}</span>
                )}
              </span>
              {sessao && (
                <span className={`progresso${prog.completo ? " completo" : ""}`} aria-label={`${prog.feitas} de ${prog.total} séries`}>
                  {prog.completo && <IconeCheck tamanho={16} />}
                  {prog.feitas}/{prog.total}
                </span>
              )}
            </>
          );
          return (
            <li key={item.id}>
              {sessao ? (
                <button className="linha-treino" onClick={() => setItemAberto(item.id)}>
                  {conteudo}
                </button>
              ) : (
                <div className="linha-treino">{conteudo}</div>
              )}
            </li>
          );
        })}
      </ol>

      {sessao && (
        <footer className="rodape" aria-live="polite">
          {erro && <p className="erro">{erro}</p>}
          {confirmandoFim ? (
            <>
              <p className="confirmacao" role="alert">
                {textoFaltam(faltam)}
              </p>
              <div className="par-botoes">
                <button className="botao-contorno alto" disabled={ocupado} onClick={() => void finalizar()}>
                  Finalizar
                </button>
                <button className="botao-principal" onClick={() => setConfirmandoFim(false)}>
                  Continuar treino
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="secundario resumo">
                {resumo.registradas} de {resumo.planejadas} séries registradas
              </p>
              <button
                className="botao-contorno alto"
                disabled={ocupado}
                onClick={() => (faltam > 0 ? setConfirmandoFim(true) : void finalizar())}
              >
                Finalizar treino
              </button>
            </>
          )}
        </footer>
      )}
    </main>
  );
}
