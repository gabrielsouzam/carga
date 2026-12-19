import { CATALOGO_PONTOS, type Ponto, dataLocal } from "@carga/domain";
import { useState } from "react";
import type { AvaliacaoResposta } from "../../worker/api/tipos";
import { pedir } from "../api";
import { GRUPOS_FORMULARIO, type RascunhoAvaliacao, corpoDoRascunho, rascunhoInicial } from "../estado-medidas";
import { BotaoVoltar } from "./BotaoVoltar";

type Props = {
  /** Na edição; sem ela, cria uma avaliação nova. */
  avaliacao?: AvaliacaoResposta;
  /** Volta para Medidas, que recarrega. */
  voltar: () => void;
};

/**
 * Registro e edição de uma avaliação. Na edição, o PUT substitui tudo: campo esvaziado apaga a
 * medida. Os erros 400 e 409 da API aparecem acima de Salvar.
 */
export function FormAvaliacao({ avaliacao, voltar }: Props) {
  const hoje = dataLocal(new Date());
  const [r, setR] = useState<RascunhoAvaliacao>(() => rascunhoInicial({ hoje, avaliacao }));
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [apagando, setApagando] = useState(false);

  const mudar = (p: Partial<RascunhoAvaliacao>) => setR((atual) => ({ ...atual, ...p }));
  const mudarValor = (ponto: Ponto, texto: string) =>
    setR((atual) => ({ ...atual, valores: { ...atual.valores, [ponto]: texto } }));

  async function salvar() {
    const lido = corpoDoRascunho(r);
    if (!lido.ok) return setErro(lido.erro);
    setOcupado(true);
    const resposta = avaliacao
      ? await pedir<AvaliacaoResposta>("PUT", `/avaliacoes/${avaliacao.id}`, lido.corpo)
      : await pedir<AvaliacaoResposta>("POST", "/avaliacoes", lido.corpo);
    setOcupado(false);
    if (resposta.ok) return voltar();
    setErro(resposta.erro);
  }

  async function apagar() {
    if (!avaliacao) return;
    setOcupado(true);
    const resposta = await pedir<null>("DELETE", `/avaliacoes/${avaliacao.id}`);
    setOcupado(false);
    if (resposta.ok) return voltar();
    setApagando(false);
    setErro(resposta.erro);
  }

  return (
    <main className="tela form-atividade">
      <BotaoVoltar rotulo="Medidas" voltar={voltar} />
      <header className="topo-treino">
        <h1>{avaliacao ? "Editar medidas" : "Registrar medidas"}</h1>
      </header>

      <div className="campos-atividade">
        <div className="par-campos">
          <label className="campo-form">
            <span className="rotulo-observacao">Data</span>
            <input type="date" value={r.data} max={hoje} onChange={(e) => mudar({ data: e.target.value })} />
          </label>
          <label className="campo-form">
            <span className="rotulo-observacao">Peso (kg)</span>
            <input
              inputMode="decimal"
              placeholder="opcional"
              value={r.peso}
              onChange={(e) => mudar({ peso: e.target.value })}
            />
          </label>
        </div>

        {GRUPOS_FORMULARIO.map((g) => (
          <fieldset key={g.titulo} className="grupo-medidas">
            <legend className="titulo-secao">{g.titulo}</legend>
            <div className="par-campos">
              {g.pontos.map((p) => (
                <label key={p} className="campo-form">
                  <span className="rotulo-observacao">{CATALOGO_PONTOS[p].nome}</span>
                  <input
                    inputMode="decimal"
                    enterKeyHint="next"
                    value={r.valores[p]}
                    onChange={(e) => mudarValor(p, e.target.value)}
                  />
                </label>
              ))}
            </div>
          </fieldset>
        ))}

        <label className="campo-form observacao-treino">
          <span className="rotulo-observacao">Observação</span>
          <textarea
            rows={2}
            placeholder="opcional"
            value={r.observacao}
            onChange={(e) => mudar({ observacao: e.target.value })}
          />
        </label>
      </div>

      <div className="espaco" />

      <div className="rodape">
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        {apagando ? (
          <>
            <p className="confirmacao">Apagar esta avaliação e as medidas dela? Não dá para desfazer.</p>
            <div className="par-botoes">
              <button className="botao-contorno alto" onClick={() => setApagando(false)}>
                Cancelar
              </button>
              <button className="botao-principal" disabled={ocupado} onClick={() => void apagar()}>
                Apagar
              </button>
            </div>
          </>
        ) : (
          <>
            <button className="botao-principal" disabled={ocupado} onClick={() => void salvar()}>
              Salvar
            </button>
            {avaliacao && (
              <button className="botao-secundario" disabled={ocupado} onClick={() => setApagando(true)}>
                Apagar
              </button>
            )}
          </>
        )}
      </div>
    </main>
  );
}
