import { useEffect, useState } from "react";

type Estado = "carregando" | "ok" | "erro";

export default function App() {
  const [api, setApi] = useState<Estado>("carregando");

  useEffect(() => {
    fetch("/api/saude")
      .then((r) => setApi(r.ok ? "ok" : "erro"))
      .catch(() => setApi("erro"));
  }, []);

  return (
    <main className="tela">
      <h1>Carga</h1>
      <p className="secundario">
        API: {api === "carregando" ? "verificando…" : api === "ok" ? "no ar" : "sem resposta"}
      </p>
    </main>
  );
}
