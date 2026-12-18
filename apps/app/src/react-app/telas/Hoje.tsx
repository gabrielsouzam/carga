import { diaDaSemana, segundaDaSemana, seriesPlanejadas, somarDias } from "@carga/domain";
import { useCallback, useEffect, useState } from "react";
import type {
  ConflitoSessao,
  RespostaFinalizar,
  RespostaHoje,
  RespostaSessao,
  RespostaTreino,
  SessaoAbertaResumo,
} from "../../worker/api/tipos";
import { pedir } from "../api";
import { estadoHoje } from "../estado-hoje";
import { DIAS, DIAS_CURTOS, dataPorExtenso, formatarCarga, rotuloCurtoTreino, rotuloDiaSessao } from "../formatar";
import { FolhaTreinos } from "./FolhaTreinos";
import { IconeCheck, IconeDescer, IconeInfo, IconeSubir } from "./icones";

/** Atividades fora do MVP, só para a faixa da semana. */
const OUTROS_DIAS: Record<number, string> = { 0: "Folga", 3: "Corrida", 4: "Futebol" };

type Props = { abrirTreino: (treinoId: number) => void };

export function Hoje({ abrirTreino }: Props) {
  const [dados, setDados] = useState<RespostaHoje | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const [treinos, setTreinos] = useState<Record<number, RespostaTreino>>({});
  const [escolhendo, setEscolhendo] = useState(false);
  const [conflito, setConflito] = useState<SessaoAbertaResumo | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    const r = await pedir<RespostaHoje>("GET", "/hoje");
    if (r.ok) {
      setDados(r.dados);
      setErro(null);
      setTreinos({});
    } else setErro(r.erro);
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const estado = dados ? estadoHoje(dados, escolhido) : null;
  const treinoId = estado?.treinoId ?? null;

  useEffect(() => {
    if (treinoId === null || treinos[treinoId]) return;
    let ativo = true;
    void pedir<RespostaTreino>("GET", `/treinos/${treinoId}`).then((r) => {
      if (ativo && r.ok) setTreinos((t) => ({ ...t, [treinoId]: r.dados }));
    });
    return () => {
      ativo = false;
    };
  }, [treinoId, treinos]);

  if (erro) {
    return (
      <main className="tela">
        <h1>Carga</h1>
        <p className="secundario">{erro}</p>
        <div className="acoes">
          <button className="botao-secundario" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </div>
      </main>
    );
  }
  if (!dados || !estado) {
    return (
      <main className="tela">
        <p className="secundario">Carregando…</p>
      </main>
    );
  }

  const resumo = dados.treinos.find((t) => t.id === treinoId) ?? null;
  const detalhe = treinoId === null ? null : treinos[treinoId];
  const aviso = conflito ?? estado.aviso;

  async function comecar() {
    if (treinoId === null) return;
    if (estado!.botao !== "comecar") return abrirTreino(treinoId);
    setOcupado(true);
    const r = await pedir<RespostaSessao>("POST", "/sessoes", { treinoId });
    setOcupado(false);
    if (r.ok) return abrirTreino(treinoId);
    if (r.status === 409) {
      const corpo = r.corpo as ConflitoSessao | null;
      if (corpo?.sessaoAberta) {
        setConflito({ ...corpo.sessaoAberta, series: 0 });
        return;
      }
    }
    setErro(r.erro);
  }

  async function finalizarAberta(sessaoId: number) {
    setOcupado(true);
    const r = await pedir<RespostaFinalizar>("POST", `/sessoes/${sessaoId}/finalizar`);
    setOcupado(false);
    if (!r.ok && r.status !== 400) return setErro(r.erro);
    setConflito(null);
    await carregar();
  }

  const segunda = segundaDaSemana(dados.data);
  const semana = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i));

  return (
    <main className="tela hoje">
      <header className="cabecalho">
        <p className="secundario">{dataPorExtenso(dados.data)}</p>
        <p className="semana-ciclo">Semana {dados.semana} do ciclo</p>
      </header>

      <ol className="faixa-semana" aria-label="Esta semana">
        {semana.map((data) => {
          const dia = diaDaSemana(data);
          const t = dados.treinos.find((x) => x.diaSemana === dia);
          const feito = dados.diasFeitos.includes(data);
          const ehHoje = data === dados.data;
          return (
            <li
              key={data}
              aria-label={`${DIAS[dia]}, ${t?.nome ?? OUTROS_DIAS[dia] ?? ""}${feito ? ", feito" : ""}${ehHoje ? ", hoje" : ""}`}
              aria-current={ehHoje ? "date" : undefined}
            >
              <span className="dia">{DIAS_CURTOS[dia]}</span>
              <span className={`caixa-dia${ehHoje ? " hoje" : ""}${feito ? " feito" : ""}${t ? " musculacao" : ""}`}>
                <span className="rotulo">{t ? rotuloCurtoTreino(t.nome) : OUTROS_DIAS[dia]}</span>
                {feito && <IconeCheck tamanho={14} />}
              </span>
            </li>
          );
        })}
      </ol>

      {dados.adaptacao && (
        <p className="nota">
          <IconeInfo />
          <span>Fase de adaptação. Nas semanas 1 e 2 o RIR alvo é 2 a 3 em todos os exercícios.</span>
        </p>
      )}

      <div className="espaco" />

      {aviso && (
        <AvisoSessaoAberta
          sessao={aviso}
          hoje={dados.data}
          ocupado={ocupado}
          continuar={() => abrirTreino(aviso.treinoId)}
          finalizar={() => void finalizarAberta(aviso.id)}
        />
      )}

      {resumo ? (
        <>
          <div className="titulo-treino">
            <h1>{resumo.nome}</h1>
            <p className="secundario">
              {estado.botao === "ver" ? "Feito hoje · " : ""}
              {resumo.exercicios} exercícios
              {dados.treinoDoDia !== null && dados.treinoDoDia !== resumo.id
                ? ` · no lugar de ${dados.treinos.find((t) => t.id === dados.treinoDoDia)?.nome}`
                : ""}
            </p>
          </div>
          <ListaExercicios treino={detalhe} />
          <div className="acoes">
            <button className="botao-principal" disabled={ocupado} onClick={() => void comecar()}>
              {estado.botao === "continuar"
                ? "Continuar treino"
                : estado.botao === "ver"
                  ? "Ver treino de hoje"
                  : "Começar treino"}
            </button>
            <button className="botao-secundario" onClick={() => setEscolhendo(true)}>
              Fazer outro treino hoje
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="titulo-treino">
            <h1>Sem musculação hoje</h1>
            <p className="secundario">
              {DIAS[diaDaSemana(dados.data)]} não tem treino de musculação no plano
              {OUTROS_DIAS[diaDaSemana(dados.data)] ? ` (${OUTROS_DIAS[diaDaSemana(dados.data)]!.toLowerCase()})` : ""}.
            </p>
          </div>
          <div className="acoes">
            <button className="botao-principal" onClick={() => setEscolhendo(true)}>
              Escolher treino
            </button>
          </div>
        </>
      )}

      {escolhendo && (
        <FolhaTreinos
          treinos={dados.treinos}
          hoje={dados.data}
          treinoDoDia={dados.treinoDoDia}
          atual={treinoId}
          escolher={(id) => {
            setEscolhido(id);
            setConflito(null);
            setEscolhendo(false);
          }}
          fechar={() => setEscolhendo(false)}
        />
      )}
    </main>
  );
}

function ListaExercicios({ treino }: { treino: RespostaTreino | null | undefined }) {
  if (!treino) return <p className="secundario lista-carregando">Carregando exercícios…</p>;
  const registradas = treino.sessaoAberta?.series ?? [];
  return (
    <ol className="lista-exercicios" aria-label="Exercícios">
      {treino.itens.map((item) => {
        const op = item.opcoes.find((o) => o.padrao) ?? item.opcoes[0];
        if (!op) return null;
        const sug = op.sugestao;
        const feitas = registradas.filter((s) => s.itemId === item.id).length;
        const completo = feitas >= seriesPlanejadas(item.meta.series, op.porLado);
        return (
          <li key={item.id}>
            <span className="nome">{op.nome}</span>
            {sug ? (
              <span className="sugestao" aria-label={`Progressão sugerida: ${formatarCarga(sug.novaCarga, op.tipoCarga)}`}>
                {sug.direcao === "subir" ? <IconeSubir /> : <IconeDescer />}
                {formatarCarga(sug.novaCarga, op.tipoCarga)}
              </span>
            ) : (
              <span className="meta">{completo ? "feito" : `${item.meta.series} séries`}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function AvisoSessaoAberta(p: {
  sessao: SessaoAbertaResumo;
  hoje: string;
  ocupado: boolean;
  continuar: () => void;
  finalizar: () => void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const dia = rotuloDiaSessao(p.sessao.data, p.hoje);
  const nome = `${p.sessao.treinoNome}${dia ? ` ${dia}` : ""}`;
  return (
    <section className="aviso" aria-live="polite">
      <p>
        <strong>{nome}</strong> está em aberto.
        {confirmando ? " Finalizar agora? As séries registradas ficam salvas." : ""}
      </p>
      <div className="aviso-acoes">
        {confirmando ? (
          <>
            <button className="botao-secundario" onClick={() => setConfirmando(false)}>
              Voltar
            </button>
            <button className="botao-contorno" disabled={p.ocupado} onClick={p.finalizar}>
              Finalizar {p.sessao.treinoNome}
            </button>
          </>
        ) : (
          <>
            <button className="botao-secundario" onClick={() => setConfirmando(true)}>
              Finalizar
            </button>
            <button className="botao-contorno" onClick={p.continuar}>
              Continuar
            </button>
          </>
        )}
      </div>
    </section>
  );
}
