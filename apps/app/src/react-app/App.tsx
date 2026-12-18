import { useState } from "react";
import { Hoje } from "./telas/Hoje";
import { TreinoProvisorio } from "./telas/TreinoProvisorio";

type Tela = { nome: "hoje" } | { nome: "treino"; treinoId: number };

export default function App() {
  const [tela, setTela] = useState<Tela>({ nome: "hoje" });

  if (tela.nome === "treino") {
    return <TreinoProvisorio treinoId={tela.treinoId} voltar={() => setTela({ nome: "hoje" })} />;
  }
  return <Hoje abrirTreino={(treinoId) => setTela({ nome: "treino", treinoId })} />;
}
