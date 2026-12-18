import { useState } from "react";
import { type Campo, lerNumero } from "../estado-registro";
import { formatarNumero } from "../formatar";
import { IconeMais, IconeMenos } from "./icones";

type Props = {
  campo: Campo;
  /** Nome para leitores de tela: "carga", "assistência", "repetições", "RIR". */
  nome: string;
  rotulo: string;
  valor: number | null;
  texto: string;
  dica: boolean;
  digitando: boolean;
  setDigitando: (sim: boolean) => void;
  mudar: (valor: number | null) => void;
  passo: (dir: 1 | -1) => void;
};

/** Campo com − e +; tocar no número abre a digitação, que aceita vírgula. */
export function CampoNumero(p: Props) {
  const [rascunho, setRascunho] = useState("");

  function abrir() {
    setRascunho(p.valor === null ? "" : formatarNumero(p.valor));
    p.setDigitando(true);
  }

  function fechar() {
    const n = lerNumero(rascunho, p.campo);
    // Texto inválido não apaga o valor anterior; texto vazio limpa o campo.
    if (n !== null || rascunho.trim() === "") p.mudar(n);
    p.setDigitando(false);
  }

  return (
    <div className="campo">
      <button className="campo-passo" aria-label={`Aumentar ${p.nome}`} onClick={() => p.passo(1)}>
        <IconeMais />
      </button>
      {p.digitando ? (
        <input
          className="campo-input"
          aria-label={p.nome}
          inputMode={p.campo === "carga" ? "decimal" : "numeric"}
          autoFocus
          value={rascunho}
          onChange={(e) => setRascunho(e.target.value)}
          onBlur={fechar}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
      ) : (
        <button className={`campo-valor${p.dica ? " dica" : ""}`} aria-label={`${p.nome}: ${p.texto}. Toque para digitar`} onClick={abrir}>
          {p.texto}
        </button>
      )}
      <span className="campo-rotulo">{p.rotulo}</span>
      <button className="campo-passo" aria-label={`Diminuir ${p.nome}`} onClick={() => p.passo(-1)}>
        <IconeMenos />
      </button>
    </div>
  );
}
