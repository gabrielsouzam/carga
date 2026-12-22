import { useEffect, useRef } from "react";
import type { OpcaoDoItem } from "../../worker/api/tipos";
import { textoUltima } from "../estado-treino";
import { IconeCheck } from "./icones";

type Props = {
  /** As opções do item e as alternativas do mesmo grupo. */
  exercicios: OpcaoDoItem[];
  atual: number;
  escolher: (exercicioId: number) => void;
  fechar: () => void;
};

/**
 * Folha de baixo "Trocar exercício": as variações do item e os exercícios do catálogo com
 * o mesmo músculo direto. Usa <dialog> nativo, como a FolhaTreinos.
 */
export function FolhaAlternativas({ exercicios, atual, escolher, fechar }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="folha"
      aria-labelledby="titulo-folha-alternativas"
      onCancel={(e) => {
        e.preventDefault();
        fechar();
      }}
      onClick={(e) => {
        if (e.target === ref.current) fechar();
      }}
    >
      <h2 id="titulo-folha-alternativas">Trocar exercício</h2>
      <div className="opcoes-treino">
        {exercicios.map((o) => (
          <button
            key={o.exercicioId}
            className={`opcao-treino${o.exercicioId === atual ? " atual" : ""}`}
            aria-pressed={o.exercicioId === atual}
            onClick={() => escolher(o.exercicioId)}
          >
            <span className="textos">
              <span className="nome">{o.nome}</span>
              <span className="info">{textoUltima(o)}</span>
            </span>
            {o.exercicioId === atual && <IconeCheck />}
          </button>
        ))}
        <button className="botao-secundario" onClick={fechar}>
          Cancelar
        </button>
      </div>
    </dialog>
  );
}
