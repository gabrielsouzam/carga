import { useEffect, useRef, useState } from "react";
import type { ItemDoTreino, RespostaTreino, SerieGravada } from "../../worker/api/tipos";
import { pedir } from "../api";
import {
  type Campo,
  type Linha,
  type Rascunhos,
  aposConfirmar,
  completa,
  linhasRegistro,
  passo,
  rotuloAtiva,
  rotuloCarga,
  rotuloLinha,
  serieAtiva,
  textoBotao,
  textoSugestaoRegistro,
  textoUltimaSerie,
  textoValor,
} from "../estado-registro";
import { rotuloDeload } from "../estado-deload";
import { chipsVariacao, podeRemover, textoMeta, trocaBloqueada, variacaoDoItem } from "../estado-treino";
import { CampoNumero } from "./CampoNumero";
import { FolhaAlternativas } from "./FolhaAlternativas";
import { IconeAvancar, IconeCheck, IconeDescer, IconeSubir } from "./icones";
import { BotaoVoltar } from "./BotaoVoltar";

type Props = {
  treino: RespostaTreino;
  sessaoId: number;
  item: ItemDoTreino;
  /** 1 a M. */
  posicao: number;
  escolhida: number | undefined;
  escolher: (exercicioId: number) => void;
  rascunhos: Rascunhos;
  setRascunhos: (r: Rascunhos) => void;
  /** Série aceita pelo servidor: entra no estado na hora, antes de recarregar. */
  aoGravar: (s: SerieGravada) => void;
  aoApagar: (serieId: number) => void;
  recarregar: () => Promise<void>;
  voltar: () => void;
  proximo: () => void;
  ultimo: boolean;
  /** Abre o histórico do item, na variação mostrada. */
  verHistorico: (exercicioId: number) => void;
  /** Remove o item, que é um extra sem séries. Devolve a mensagem de erro, ou null. */
  removerExtra: () => Promise<string | null>;
};

const CAMPOS: Campo[] = ["carga", "reps", "rir"];

export function Registro(p: Props) {
  const { item, treino } = p;
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const [digitando, setDigitando] = useState<Campo | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [apagando, setApagando] = useState(false);
  const [trocando, setTrocando] = useState(false);
  const linhaAtiva = useRef<HTMLButtonElement>(null);

  const series = treino.sessaoAberta?.series ?? [];
  const op = variacaoDoItem(item, series, p.escolhida);
  const bloqueada = trocaBloqueada(item, series);
  const linhas = linhasRegistro(item, op, series, p.rascunhos);
  const ativa = serieAtiva(linhas, selecionada);
  const sugestao = textoSugestaoRegistro(op);
  const chaveAtiva = ativa?.chave ?? null;

  // A série ativa fica visível acima do painel.
  useEffect(() => {
    linhaAtiva.current?.scrollIntoView({ block: "nearest" });
  }, [chaveAtiva]);
  const nomeCarga = op.tipoCarga === "assistida" ? "assistência" : op.tipoCarga === "corporal" ? "peso extra" : "carga";
  const nomes: Record<Campo, string> = { carga: nomeCarga, reps: "repetições", rir: "RIR" };
  const rotulos: Record<Campo, string> = { carga: rotuloCarga(op.tipoCarga), reps: "reps", rir: "RIR" };

  function selecionar(l: Linha | null) {
    setSelecionada(l?.chave ?? null);
    setDigitando(null);
    setApagando(false);
    setErro(null);
  }

  function mudar(l: Linha, campo: Campo, valor: number | null) {
    p.setRascunhos({ ...p.rascunhos, [l.chave]: { ...l.valores, [campo]: valor } });
    setErro(null);
  }

  function tocarPasso(l: Linha, campo: Campo, dir: 1 | -1) {
    const n = passo(campo, l.valores[campo], dir, {
      incremento: op.incremento,
      repsMin: item.meta.repsMin,
      rirMax: item.meta.rir.max,
    });
    if (n === "digitar") setDigitando(campo);
    else mudar(l, campo, n);
  }

  async function confirmar(l: Linha) {
    const v = l.valores;
    if (!completa(v) || ocupado) return;
    setOcupado(true);
    setErro(null);
    const r = await pedir<SerieGravada>("PUT", `/sessoes/${p.sessaoId}/series`, {
      itemId: item.id,
      exercicioId: op.exercicioId,
      numero: l.numero,
      lado: l.lado,
      ...v,
    });
    setOcupado(false);
    // Recusada: a linha continua como estava, com o que foi digitado.
    if (!r.ok) return setErro(r.erro);
    p.setRascunhos(aposConfirmar(l, p.rascunhos));
    p.aoGravar(r.dados);
    selecionar(null);
    void p.recarregar();
  }

  async function apagar(l: Linha) {
    if (!l.gravada || ocupado) return;
    setOcupado(true);
    setErro(null);
    const r = await pedir<null>("DELETE", `/sessoes/${p.sessaoId}/series/${l.gravada.id}`);
    setOcupado(false);
    if (!r.ok) {
      setApagando(false);
      return setErro(r.erro);
    }
    const { [l.chave]: _, ...resto } = p.rascunhos;
    p.setRascunhos(resto);
    p.aoApagar(l.gravada.id);
    selecionar(null);
    void p.recarregar();
  }

  /** Tira o exercício extra da sessão. Se der certo, a tela Treino volta para a lista. */
  async function remover() {
    setOcupado(true);
    setErro(null);
    const falha = await p.removerExtra();
    if (falha === null) return;
    setOcupado(false);
    setErro(falha);
  }

  return (
    <main className="tela registro">
      {/* Fora da área que rola, para o voltar ficar sempre visível. */}
      <div className="registro-topo">
        <BotaoVoltar rotulo={treino.nome} voltar={p.voltar} />
        <span className="secundario">
          Exercício {p.posicao} de {treino.itens.length}
        </span>
      </div>
      <div className="registro-conteudo">
        <header className="registro-cabecalho">
          <h1>{op.nome}</h1>
          <p className="meta">
            {textoMeta(item.meta)}
            {item.extra && <span className="rotulo-deload">Extra</span>}
            {treino.deload && <span className="rotulo-deload">{rotuloDeload(true)}</span>}
          </p>
          {item.meta.observacao && <p className="observacao">{item.meta.observacao}</p>}
        </header>

        {(item.opcoes.length > 1 || item.alternativas.length > 0) && (
          <div className="variacoes-bloco">
            <div className="variacoes" role="group" aria-label="Variação">
              {chipsVariacao(item, op).map((o) => {
                const ativo = o.exercicioId === op.exercicioId;
                return (
                  <button
                    key={o.exercicioId}
                    aria-pressed={ativo}
                    disabled={!ativo && bloqueada}
                    onClick={() => {
                      p.escolher(o.exercicioId);
                      selecionar(null);
                    }}
                  >
                    {o.nomeCurto}
                  </button>
                );
              })}
              {item.alternativas.length > 0 && (
                <button disabled={bloqueada} onClick={() => setTrocando(true)}>
                  Trocar
                </button>
              )}
            </div>
            {bloqueada && <p className="nota-curta">Já há séries com outra variação. Apague-as para trocar.</p>}
          </div>
        )}
        {trocando && (
          <FolhaAlternativas
            exercicios={[...item.opcoes, ...item.alternativas]}
            atual={op.exercicioId}
            escolher={(id) => {
              p.escolher(id);
              selecionar(null);
              setTrocando(false);
            }}
            fechar={() => setTrocando(false)}
          />
        )}

        {sugestao ? (
          <p className="sugestao-registro">
            {op.sugestao?.direcao === "descer" ? <IconeDescer tamanho={18} /> : <IconeSubir tamanho={18} />}
            <span>
              <strong>{sugestao.titulo}</strong> <span className="secundario">{sugestao.detalhe}</span>
            </span>
          </p>
        ) : (
          !op.ultima && (
            <p className="nota-curta primeira-vez">
              Primeira vez neste exercício. A faixa da meta aparece como dica; toque em + para preencher.
            </p>
          )
        )}

        <div className="tabela-series" aria-label="Séries">
          <div className={`tabela-linha cabecalho${op.porLado ? " por-lado" : ""}`} aria-hidden="true">
            <span>Série</span>
            <span>{rotuloCarga(op.tipoCarga)}</span>
            <span>Reps</span>
            <span>RIR</span>
            <span />
          </div>
          {linhas.map((l) => {
            const ehAtiva = ativa?.chave === l.chave;
            const vals = CAMPOS.map((c) => textoValor(c, l.valores, op.tipoCarga, item.meta));
            return (
              <button
                key={l.chave}
                ref={ehAtiva ? linhaAtiva : undefined}
                className={`tabela-linha${op.porLado ? " por-lado" : ""}${ehAtiva ? " ativa" : ""}${l.gravada ? " feita" : ""}`}
                aria-current={ehAtiva ? "true" : undefined}
                aria-label={`Série ${rotuloLinha(l)}: ${vals.map((v) => v.texto).join(", ")}${l.gravada ? ", confirmada" : ""}`}
                onClick={() => selecionar(ehAtiva && l.gravada ? null : l)}
              >
                <span className="rotulo">{rotuloLinha(l)}</span>
                {vals.map((v, i) => (
                  <span key={CAMPOS[i]} className={v.dica ? "dica" : l.gravada ? "" : "provisorio"}>
                    {v.texto}
                  </span>
                ))}
                <span className="marca">{l.gravada && <IconeCheck tamanho={18} />}</span>
              </button>
            );
          })}
        </div>

        {podeRemover(item, series) && (
          <button className="botao-link remover-extra" disabled={ocupado} onClick={() => void remover()}>
            Remover do treino
          </button>
        )}
      </div>

      <section className="painel" aria-live="polite">
        {ativa ? (
          <>
            <div className="painel-titulo">
              <p className="rotulo-ativa">{rotuloAtiva(ativa, item.meta.series)}</p>
              <p className="secundario">{textoUltimaSerie(ativa, op.tipoCarga)}</p>
            </div>
            <div className="campos">
              {CAMPOS.map((c) => {
                const v = textoValor(c, ativa.valores, op.tipoCarga, item.meta);
                return (
                  <CampoNumero
                    key={`${ativa.chave}:${c}`}
                    campo={c}
                    nome={nomes[c]}
                    rotulo={rotulos[c]}
                    valor={ativa.valores[c]}
                    texto={v.texto}
                    dica={v.dica}
                    digitando={digitando === c}
                    setDigitando={(sim) => setDigitando(sim ? c : null)}
                    mudar={(n) => mudar(ativa, c, n)}
                    passo={(dir) => tocarPasso(ativa, c, dir)}
                    avisar={setErro}
                  />
                );
              })}
            </div>
            {erro && (
              <p className="erro" role="alert">
                {erro}
              </p>
            )}
            <button
              className="botao-principal"
              disabled={!completa(ativa.valores) || ocupado}
              onClick={() => void confirmar(ativa)}
            >
              {textoBotao(ativa)}
            </button>
            {ativa.gravada && (
              <div className="edicao-acoes">
                {apagando ? (
                  <>
                    <span>Apagar a série {rotuloLinha(ativa)}?</span>
                    <button className="botao-secundario" onClick={() => setApagando(false)}>
                      Cancelar
                    </button>
                    <button className="botao-secundario perigo" disabled={ocupado} onClick={() => void apagar(ativa)}>
                      Apagar
                    </button>
                  </>
                ) : (
                  <>
                    <button className="botao-secundario" onClick={() => selecionar(null)}>
                      Cancelar correção
                    </button>
                    <button className="botao-secundario" onClick={() => setApagando(true)}>
                      Apagar série
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <p className="concluido">
              <IconeCheck />
              Todas as séries registradas
            </p>
            {erro && (
              <p className="erro" role="alert">
                {erro}
              </p>
            )}
          </>
        )}
        <div className="navegacao">
          <button className="botao-link" onClick={() => p.verHistorico(op.exercicioId)}>
            Ver histórico
          </button>
          <button className={ativa ? "botao-contorno" : "botao-contorno destaque"} onClick={p.proximo}>
            {p.ultimo ? "Voltar ao treino" : "Próximo exercício"}
            <IconeAvancar />
          </button>
        </div>
      </section>
    </main>
  );
}
