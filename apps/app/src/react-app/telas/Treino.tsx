import { useCallback, useEffect, useState } from "react";
import type { RespostaExtra, RespostaFinalizar, RespostaObservacao, RespostaTreino } from "../../worker/api/tipos";
import { pedir } from "../api";
import { rotuloDeload } from "../estado-deload";
import type { Rascunhos } from "../estado-registro";
import {
  type Escolhas,
  comObservacao,
  comSerie,
  observacaoMudou,
  progressoItem,
  resumoSessao,
  semSerie,
  textoFaltam,
  textoMeta,
  textoSugestaoLista,
  textoUltima,
  itemParaHistorico,
  variacaoDoItem,
} from "../estado-treino";
import { BotaoVoltar } from "./BotaoVoltar";
import { FolhaExtras } from "./FolhaExtras";
import { Historico } from "./Historico";
import { IconeCheck, IconeDescer, IconeMais, IconeSubir } from "./icones";
import { Registro } from "./Registro";
import { Esqueleto } from "./Esqueleto";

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
  const [adicionando, setAdicionando] = useState(false);
  const [confirmandoFim, setConfirmandoFim] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [historico, setHistorico] = useState<{ itemId: number; exercicioId: number } | null>(null);
  // Texto do campo de observação; null enquanto não foi editado (mostra o gravado).
  const [obsTexto, setObsTexto] = useState<string | null>(null);
  const [erroObs, setErroObs] = useState<string | null>(null);
  const [editandoObs, setEditandoObs] = useState(false);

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
        <Esqueleto titulo linhas={6} />
      </main>
    );
  }

  const sessao = treino.sessaoAberta;
  const series = sessao?.series ?? [];
  const indiceAberto = treino.itens.findIndex((i) => i.id === itemAberto);

  const itemHistorico = historico && treino.itens.find((i) => i.id === historico.itemId);
  if (itemHistorico) {
    return (
      <Historico
        item={itemParaHistorico(itemHistorico, historico.exercicioId)}
        exercicioId={historico.exercicioId}
        voltar={() => setHistorico(null)}
      />
    );
  }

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
        verHistorico={(exercicioId) => setHistorico({ itemId: item.id, exercicioId })}
        removerExtra={async () => {
          const r = await pedir<null>("DELETE", `/sessoes/${sessao.id}/extras/${item.id}`);
          if (!r.ok) return r.erro;
          setItemAberto(null);
          await carregar();
          return null;
        }}
      />
    );
  }

  const resumo = resumoSessao(treino, escolhas);
  const faltam = resumo.planejadas - resumo.registradas;

  /** A sessão cuja observação a tela mostra: a aberta, senão a finalizada hoje. */
  const sessaoObs = sessao ?? treino.finalizadaHoje;
  const obsSalva = sessaoObs?.observacao ?? null;
  const obsCampo = obsTexto ?? obsSalva ?? "";

  /** Grava a observação se mudou. false se a gravação falhou (o texto digitado fica). */
  async function salvarObservacao(): Promise<boolean> {
    if (!sessaoObs || obsTexto === null || !observacaoMudou(obsSalva, obsTexto)) return true;
    setErroObs(null);
    const r = await pedir<RespostaObservacao>("PATCH", `/sessoes/${sessaoObs.id}`, { observacao: obsTexto });
    if (!r.ok) {
      setErroObs(`Não foi possível salvar a observação. ${r.erro}`);
      return false;
    }
    setTreino((t) => t && comObservacao(t, r.dados.id, r.dados.observacao));
    return true;
  }

  /** Adiciona o extra e abre o Registro dele. */
  async function adicionarExtra(exercicioId: number): Promise<string | null> {
    if (!sessao) return null;
    const r = await pedir<RespostaExtra>("POST", `/sessoes/${sessao.id}/extras`, { exercicioId });
    if (!r.ok) return r.erro;
    // Guarda a observação em edição: abrir o Registro desmonta o campo.
    void salvarObservacao();
    await carregar();
    setAdicionando(false);
    setItemAberto(r.dados.itemId);
    return null;
  }

  async function finalizar() {
    if (!sessao) return;
    setOcupado(true);
    // Salva a observação antes, para não perder o texto; se falhar, não finaliza.
    if (!(await salvarObservacao())) {
      setOcupado(false);
      setConfirmandoFim(false);
      return;
    }
    const r = await pedir<RespostaFinalizar>("POST", `/sessoes/${sessao.id}/finalizar`);
    setOcupado(false);
    if (r.ok) return voltar();
    setConfirmandoFim(false);
    setErro(r.erro);
  }

  const rotuloMeta = rotuloDeload(treino.deload);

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
                <span className="meta">
                  {textoMeta(item.meta)}
                  {item.extra && <span className="rotulo-deload">Extra</span>}
                  {rotuloMeta && <span className="rotulo-deload">{rotuloMeta}</span>}
                </span>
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
        <button className="botao-adicionar" onClick={() => setAdicionando(true)}>
          <IconeMais tamanho={20} />
          Adicionar exercício
        </button>
      )}
      {sessao && adicionando && (
        <FolhaExtras
          exercicios={treino.extrasDisponiveis}
          adicionar={adicionarExtra}
          fechar={() => setAdicionando(false)}
        />
      )}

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
              <CampoObservacao
                texto={obsCampo}
                mudar={setObsTexto}
                aoSair={() => void salvarObservacao()}
                erro={erroObs}
              />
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

      {!sessao && treino.finalizadaHoje && (
        <footer className="rodape">
          {editandoObs ? (
            <>
              <CampoObservacao texto={obsCampo} mudar={setObsTexto} erro={erroObs} />
              <div className="par-botoes">
                <button
                  className="botao-contorno alto"
                  onClick={() => {
                    setObsTexto(null);
                    setErroObs(null);
                    setEditandoObs(false);
                  }}
                >
                  Cancelar
                </button>
                <button
                  className="botao-principal"
                  disabled={ocupado}
                  onClick={async () => {
                    setOcupado(true);
                    const ok = await salvarObservacao();
                    setOcupado(false);
                    if (ok) {
                      setObsTexto(null);
                      setEditandoObs(false);
                    }
                  }}
                >
                  Salvar
                </button>
              </div>
            </>
          ) : (
            <>
              {obsSalva && (
                <div className="observacao-lida">
                  <p className="rotulo-observacao">Observação do treino</p>
                  <p>{obsSalva}</p>
                </div>
              )}
              <button className="botao-contorno alto" onClick={() => setEditandoObs(true)}>
                {obsSalva ? "Editar observação" : "Adicionar observação"}
              </button>
            </>
          )}
        </footer>
      )}
    </main>
  );
}

function CampoObservacao(p: { texto: string; mudar: (t: string) => void; aoSair?: () => void; erro: string | null }) {
  return (
    <div className="observacao-treino">
      <label htmlFor="observacao-treino" className="rotulo-observacao">
        Observação do treino
      </label>
      <textarea
        id="observacao-treino"
        rows={2}
        maxLength={1000}
        placeholder="Ex.: Dormi mal. Na última série desci só até a paralela."
        value={p.texto}
        onChange={(e) => p.mudar(e.target.value)}
        onBlur={p.aoSair}
      />
      {p.erro && (
        <p className="erro" role="alert">
          {p.erro}
        </p>
      )}
    </div>
  );
}
