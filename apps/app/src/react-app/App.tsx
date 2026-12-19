import type { TipoAtividade } from "@carga/domain";
import { useState } from "react";
import type { AtividadeResposta } from "../worker/api/tipos";
import { Atividades } from "./telas/Atividades";
import { FormAtividade } from "./telas/FormAtividade";
import { Hoje } from "./telas/Hoje";
import { Treino } from "./telas/Treino";
import { Volume } from "./telas/Volume";

/**
 * O Registro de série vive dentro da tela Treino, que guarda a sessão e os rascunhos.
 * O formulário de atividade volta para a tela de onde foi aberto (Hoje ou Atividades),
 * que recarrega ao montar.
 */
type Tela =
  | { nome: "hoje" }
  | { nome: "treino"; treinoId: number }
  | { nome: "atividades" }
  | { nome: "volume" }
  | { nome: "atividade"; atividade?: AtividadeResposta; tipo?: TipoAtividade; origem: "hoje" | "atividades" };

export default function App() {
  const [tela, setTela] = useState<Tela>({ nome: "hoje" });

  if (tela.nome === "treino") {
    return <Treino treinoId={tela.treinoId} voltar={() => setTela({ nome: "hoje" })} />;
  }
  if (tela.nome === "atividades") {
    return (
      <Atividades
        voltar={() => setTela({ nome: "hoje" })}
        editar={(atividade) => setTela({ nome: "atividade", atividade, origem: "atividades" })}
        registrar={() => setTela({ nome: "atividade", origem: "atividades" })}
      />
    );
  }
  if (tela.nome === "volume") {
    return <Volume voltar={() => setTela({ nome: "hoje" })} />;
  }
  if (tela.nome === "atividade") {
    const origem = tela.origem;
    return (
      <FormAtividade
        atividade={tela.atividade}
        tipo={tela.tipo}
        rotuloVoltar={origem === "hoje" ? "Hoje" : "Atividades"}
        voltar={() => setTela({ nome: origem })}
      />
    );
  }
  return (
    <Hoje
      abrirTreino={(treinoId) => setTela({ nome: "treino", treinoId })}
      abrirAtividades={() => setTela({ nome: "atividades" })}
      abrirVolume={() => setTela({ nome: "volume" })}
      registrarAtividade={(tipo) => setTela({ nome: "atividade", tipo, origem: "hoje" })}
      editarAtividade={(atividade) => setTela({ nome: "atividade", atividade, origem: "hoje" })}
    />
  );
}
