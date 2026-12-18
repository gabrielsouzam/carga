import { IconeVoltar } from "./icones";

export function BotaoVoltar({ rotulo, voltar }: { rotulo: string; voltar: () => void }) {
  return (
    <button className="botao-voltar" onClick={voltar}>
      <IconeVoltar />
      {rotulo}
    </button>
  );
}
