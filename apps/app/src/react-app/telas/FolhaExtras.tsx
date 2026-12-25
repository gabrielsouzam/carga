import { useEffect, useRef, useState } from "react";
import type { ExtraDisponivel } from "../../worker/api/tipos";
import { gruposExtras } from "../estado-treino";

type Props = {
  exercicios: ExtraDisponivel[];
  /** Adiciona o extra. Devolve a mensagem de erro, ou null se deu certo. */
  adicionar: (exercicioId: number) => Promise<string | null>;
  fechar: () => void;
};

/** Folha de baixo "Adicionar exercício": o catálogo por músculo. Usa <dialog>, como a FolhaAlternativas. */
export function FolhaExtras({ exercicios, adicionar, fechar }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  async function escolher(exercicioId: number) {
    setOcupado(true);
    setErro(null);
    const falha = await adicionar(exercicioId);
    // Sem erro, a tela já fechou a folha.
    if (falha === null) return;
    setErro(falha);
    setOcupado(false);
  }

  return (
    <dialog
      ref={ref}
      className="folha folha-extras"
      aria-labelledby="titulo-folha-extras"
      onCancel={(e) => {
        e.preventDefault();
        fechar();
      }}
      onClick={(e) => {
        if (e.target === ref.current) fechar();
      }}
    >
      <h2 id="titulo-folha-extras">Adicionar exercício</h2>
      <p className="secundario nota-extras">Entra só no treino de hoje, sem mudar o plano.</p>
      <div className="lista-extras">
        {gruposExtras(exercicios).map((g) => (
          <section key={g.nome} aria-label={g.nome}>
            <h3 className="titulo-secao">{g.nome}</h3>
            <div className="opcoes-treino">
              {g.exercicios.map((e) => (
                <button
                  key={e.exercicioId}
                  className="opcao-treino compacta"
                  disabled={ocupado}
                  onClick={() => void escolher(e.exercicioId)}
                >
                  <span className="nome">{e.nome}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <button className="botao-secundario" onClick={fechar}>
        Cancelar
      </button>
    </dialog>
  );
}
