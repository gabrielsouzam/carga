import { IconeVoltar } from "./icones";

/** Lugar da tela Treino, que vem no próximo passo. */
export function TreinoProvisorio({ treinoId, voltar }: { treinoId: number; voltar: () => void }) {
  return (
    <main className="tela">
      <button className="botao-voltar" onClick={voltar}>
        <IconeVoltar />
        Hoje
      </button>
      <h1 className="titulo-pagina">Treino</h1>
      <p className="secundario">A tela do treino {treinoId} entra no próximo passo.</p>
    </main>
  );
}
