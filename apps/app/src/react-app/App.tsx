import { useState } from "react";
import { Hoje } from "./telas/Hoje";
import { Treino } from "./telas/Treino";

/** O Registro de série vive dentro da tela Treino, que guarda a sessão e os rascunhos. */
type Tela = { nome: "hoje" } | { nome: "treino"; treinoId: number };

export default function App() {
  const [tela, setTela] = useState<Tela>({ nome: "hoje" });

  if (tela.nome === "treino") {
    return <Treino treinoId={tela.treinoId} voltar={() => setTela({ nome: "hoje" })} />;
  }
  return <Hoje abrirTreino={(treinoId) => setTela({ nome: "treino", treinoId })} />;
}
