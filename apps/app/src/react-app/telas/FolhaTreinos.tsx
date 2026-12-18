import { useEffect, useRef } from "react";
import type { TreinoResumo } from "../../worker/api/tipos";
import { DIAS, quandoFoiFeito } from "../formatar";
import { IconeCheck } from "./icones";

type Props = {
  treinos: TreinoResumo[];
  hoje: string;
  treinoDoDia: number | null;
  atual: number | null;
  escolher: (treinoId: number) => void;
  fechar: () => void;
};

/** Folha de baixo "Qual treino hoje?". Usa <dialog> nativo: foco preso e Esc fecham sozinhos. */
export function FolhaTreinos({ treinos, hoje, treinoDoDia, atual, escolher, fechar }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="folha"
      aria-labelledby="titulo-folha"
      onCancel={(e) => {
        e.preventDefault();
        fechar();
      }}
      onClick={(e) => {
        if (e.target === ref.current) fechar();
      }}
    >
      <h2 id="titulo-folha">Qual treino hoje?</h2>
      <div className="opcoes-treino">
        {treinos.map((t) => (
          <button
            key={t.id}
            className={`opcao-treino${t.id === atual ? " atual" : ""}`}
            aria-pressed={t.id === atual}
            onClick={() => escolher(t.id)}
          >
            <span className="textos">
              <span className="nome">{t.nome}</span>
              <span className="info">
                {DIAS[t.diaSemana]}
                {t.id === treinoDoDia ? " · plano de hoje" : ""} · {quandoFoiFeito(t.ultimaData, hoje)} ·{" "}
                {t.exercicios} exercícios
              </span>
            </span>
            {t.id === atual && <IconeCheck />}
          </button>
        ))}
        <button className="botao-secundario" onClick={fechar}>
          Cancelar
        </button>
      </div>
    </dialog>
  );
}
