import { type TipoAtividade, diaDaSemana, segundaDaSemana, seriesPlanejadas, somarDias } from "@carga/domain";
import { useCallback, useEffect, useState } from "react";
import type {
  AtividadeResposta,
  ConflitoSessao,
  RespostaFinalizar,
  RespostaHoje,
  RespostaSessao,
  RespostaTreino,
  SessaoAbertaResumo,
} from "../../worker/api/tipos";
import { pedir } from "../api";
import {
  diaSemMusculacao,
  marcaDia,
  resumoAtividade,
  rotuloDiaSemTreino,
  rotuloRegistrar,
  tituloDia,
} from "../estado-atividade";
import { type AcaoDeload, linhaDeload } from "../estado-deload";
import { estadoHoje } from "../estado-hoje";
import { DIAS, DIAS_CURTOS, dataPorExtenso, formatarCarga, rotuloCurtoTreino, rotuloDiaSessao, textoSeries } from "../formatar";
import { FolhaTreinos } from "./FolhaTreinos";
import { IconeCheck, IconeDescer, IconeInfo, IconeSubir } from "./icones";

type Props = {
  abrirTreino: (treinoId: number) => void;
  abrirAtividades: () => void;
  abrirVolume: () => void;
  abrirMedidas: () => void;
  registrarAtividade: (tipo: TipoAtividade) => void;
  editarAtividade: (a: AtividadeResposta) => void;
};

export function Hoje({
  abrirTreino,
  abrirAtividades,
  abrirVolume,
  abrirMedidas,
  registrarAtividade,
  editarAtividade,
}: Props) {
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

  async function mudarDeload(acao: AcaoDeload) {
    setOcupado(true);
    const r =
      acao.metodo === "POST"
        ? await pedir("POST", "/deloads", { semanaInicio: acao.semana })
        : await pedir("DELETE", `/deloads/${acao.semana}`);
    setOcupado(false);
    // 409 (já marcada) e 404 (já desmarcada) só querem dizer que a tela estava velha.
    if (!r.ok && r.status !== 409 && r.status !== 404) return setErro(r.erro);
    await carregar();
  }

  const semMusculacao = diaSemMusculacao(dados);
  const deload = linhaDeload(dados);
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
          const { feito, extra } = marcaDia(data, dados);
          const ehHoje = data === dados.data;
          const outro = rotuloDiaSemTreino(data);
          return (
            <li
              key={data}
              aria-label={`${DIAS[dia]}, ${t?.nome ?? outro ?? ""}${feito ? ", feito" : ""}${extra ? ", atividade extra" : ""}${ehHoje ? ", hoje" : ""}`}
              aria-current={ehHoje ? "date" : undefined}
            >
              <span className="dia">{DIAS_CURTOS[dia]}</span>
              <span className={`caixa-dia${ehHoje ? " hoje" : ""}${feito ? " feito" : ""}${t ? " musculacao" : ""}`}>
                <span className="rotulo">{t ? rotuloCurtoTreino(t.nome) : outro}</span>
                {feito && <IconeCheck tamanho={14} />}
                {extra && <span className="ponto-extra" />}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="faixa-acoes">
        <button className="botao-link" onClick={abrirVolume}>
          Volume
        </button>
        <button className="botao-link" onClick={abrirAtividades}>
          Atividades
        </button>
        <button className="botao-link" onClick={abrirMedidas}>
          Medidas
        </button>
      </div>

      {deload && (
        <div className="linha-deload">
          <p>{deload.texto}</p>
          <div className="acoes-deload">
            {deload.acoes.map((a) => (
              <button key={`${a.metodo}:${a.semana}`} className="botao-link" disabled={ocupado} onClick={() => void mudarDeload(a)}>
                {a.rotulo}
              </button>
            ))}
          </div>
        </div>
      )}

      {dados.lembreteMedidas && (
        <div className="linha-deload">
          <p>{dados.lembreteMedidas}</p>
          <div className="acoes-deload">
            <button className="botao-link" onClick={abrirMedidas}>
              Abrir medidas
            </button>
          </div>
        </div>
      )}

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
      ) : semMusculacao && semMusculacao.planejada !== "descanso" ? (
        <DiaDeAtividade
          tipo={semMusculacao.planejada}
          registrada={semMusculacao.registrada}
          registrar={() => registrarAtividade(semMusculacao.planejada as TipoAtividade)}
          editar={editarAtividade}
          escolherTreino={() => setEscolhendo(true)}
        />
      ) : (
        <>
          <div className="titulo-treino">
            <h1>Sem musculação hoje</h1>
            <p className="secundario">
              {DIAS[diaDaSemana(dados.data)]} não tem treino de musculação no plano
              {rotuloDiaSemTreino(dados.data) ? ` (${rotuloDiaSemTreino(dados.data)!.toLowerCase()})` : ""}.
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

/** Quarta e quinta: o registro da corrida ou do futebol, e a musculação como alternativa. */
function DiaDeAtividade(p: {
  tipo: TipoAtividade;
  registrada: AtividadeResposta | null;
  registrar: () => void;
  editar: (a: AtividadeResposta) => void;
  escolherTreino: () => void;
}) {
  const { registrada } = p;
  return (
    <>
      <div className="titulo-treino">
        <h1>{tituloDia(p.tipo)}</h1>
        {registrada ? (
          <p className="resumo-atividade">
            <IconeCheck tamanho={18} />
            <span>{resumoAtividade(registrada)}</span>
          </p>
        ) : (
          <p className="secundario">Registre depois de terminar, com a duração e o esforço.</p>
        )}
      </div>
      <div className="acoes">
        {registrada ? (
          <button className="botao-contorno alto" onClick={() => p.editar(registrada)}>
            Editar
          </button>
        ) : (
          <button className="botao-principal" onClick={p.registrar}>
            {rotuloRegistrar(p.tipo)}
          </button>
        )}
        <button className="botao-secundario" onClick={p.escolherTreino}>
          Escolher treino
        </button>
      </div>
    </>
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
              <span className="meta">{completo ? "feito" : textoSeries(item.meta.series)}</span>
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
