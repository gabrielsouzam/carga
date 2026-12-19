import { type TipoAtividade, dataLocal } from "@carga/domain";
import { useState } from "react";
import type { AtividadeResposta } from "../../worker/api/tipos";
import { pedir } from "../api";
import { type Rascunho, corpoDoPatch, corpoDoRascunho, passoEsforco, rascunhoInicial } from "../estado-atividade";
import { NOME_ATIVIDADE } from "../formatar";
import { BotaoVoltar } from "./BotaoVoltar";
import { IconeMais, IconeMenos } from "./icones";

type Props = {
  /** Na edição; sem ela, cria uma atividade nova. */
  atividade?: AtividadeResposta;
  /** Tipo inicial de uma atividade nova. */
  tipo?: TipoAtividade;
  rotuloVoltar: string;
  /** Volta para a tela de origem, que recarrega. */
  voltar: () => void;
};

const TIPOS: TipoAtividade[] = ["corrida", "futebol"];

/** Registro e edição de corrida e futebol. Os erros 400 da API aparecem acima de Salvar. */
export function FormAtividade({ atividade, tipo, rotuloVoltar, voltar }: Props) {
  const hoje = dataLocal(new Date());
  const [r, setR] = useState<Rascunho>(() => rascunhoInicial({ hoje, tipo, atividade }));
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [apagando, setApagando] = useState(false);

  const mudar = (p: Partial<Rascunho>) => setR((atual) => ({ ...atual, ...p }));

  async function salvar() {
    const lido = corpoDoRascunho(r);
    if (!lido.ok) return setErro(lido.erro);
    let resposta;
    if (atividade) {
      const patch = corpoDoPatch(atividade, lido.corpo);
      if (Object.keys(patch).length === 0) return voltar();
      setOcupado(true);
      resposta = await pedir<AtividadeResposta>("PATCH", `/atividades/${atividade.id}`, patch);
    } else {
      setOcupado(true);
      resposta = await pedir<AtividadeResposta>("POST", "/atividades", lido.corpo);
    }
    setOcupado(false);
    if (resposta.ok) return voltar();
    setErro(resposta.erro);
  }

  async function apagar() {
    if (!atividade) return;
    setOcupado(true);
    const resposta = await pedir<null>("DELETE", `/atividades/${atividade.id}`);
    setOcupado(false);
    if (resposta.ok) return voltar();
    setApagando(false);
    setErro(resposta.erro);
  }

  return (
    <main className="tela form-atividade">
      <BotaoVoltar rotulo={rotuloVoltar} voltar={voltar} />
      <header className="topo-treino">
        <h1>{atividade ? `Editar ${NOME_ATIVIDADE[r.tipo].toLowerCase()}` : "Registrar atividade"}</h1>
      </header>

      <div className="campos-atividade">
        <div className="variacoes" role="group" aria-label="Tipo">
          {TIPOS.map((t) => (
            <button key={t} aria-pressed={r.tipo === t} onClick={() => mudar({ tipo: t })}>
              {NOME_ATIVIDADE[t]}
            </button>
          ))}
        </div>

        <label className="campo-form">
          <span className="rotulo-observacao">Data</span>
          <input
            type="date"
            value={r.data}
            max={hoje}
            onChange={(e) => mudar({ data: e.target.value })}
          />
        </label>

        <div className="par-campos">
          <label className="campo-form">
            <span className="rotulo-observacao">Duração (min)</span>
            <input
              inputMode="numeric"
              enterKeyHint="next"
              placeholder="45"
              value={r.duracao}
              onChange={(e) => mudar({ duracao: e.target.value })}
            />
          </label>
          {r.tipo === "corrida" && (
            <label className="campo-form">
              <span className="rotulo-observacao">Distância (km)</span>
              <input
                inputMode="decimal"
                placeholder="opcional"
                value={r.distancia}
                onChange={(e) => mudar({ distancia: e.target.value })}
              />
            </label>
          )}
        </div>

        <div className="campo-form">
          <span className="rotulo-observacao" id="rotulo-esforco">
            Esforço percebido (0 a 10)
          </span>
          <div className="esforco" role="group" aria-labelledby="rotulo-esforco">
            <button
              className="campo-passo"
              aria-label="Diminuir esforço"
              onClick={() => mudar({ esforco: passoEsforco(r.esforco, -1) })}
            >
              <IconeMenos />
            </button>
            <output className={`esforco-valor${r.esforco === null ? " dica" : ""}`} aria-live="polite">
              {r.esforco ?? "—"}
            </output>
            <button
              className="campo-passo"
              aria-label="Aumentar esforço"
              onClick={() => mudar({ esforco: passoEsforco(r.esforco, 1) })}
            >
              <IconeMais />
            </button>
          </div>
          {r.esforco !== null && (
            <button className="botao-link limpar-esforco" onClick={() => mudar({ esforco: null })}>
              Sem esforço
            </button>
          )}
        </div>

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
            <p className="confirmacao">Apagar esta atividade? Não dá para desfazer.</p>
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
            {atividade && (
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
