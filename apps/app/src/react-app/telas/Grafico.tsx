import { type KeyboardEvent, useState } from "react";
import {
  ALTURA_GRAFICO,
  LARGURA_GRAFICO,
  type PontoGrafico,
  TEXTO_POUCOS_REGISTROS,
  escalaGrafico,
} from "../estado-grafico";
import { formatarNumero } from "../formatar";

type Props = {
  /** Da mais antiga para a mais recente. */
  pontos: PontoGrafico[];
  /** "Carga (kg)", "Assistência (kg), menor é melhor"... */
  rotuloEixo: string;
  /** Com 0 ou 1 registro, o gráfico dá lugar à frase. */
  visivel: boolean;
  modo?: "linha" | "barras";
  /** Rótulo dos ticks do eixo y; o padrão é o número com vírgula. */
  formatarY?: (v: number) => string;
  passos?: number[];
  /** Nota abaixo do gráfico, como a das dobras que entraram na soma. */
  nota?: string | null;
};

/**
 * Gráfico em SVG desenhado à mão, com o cálculo em estado-grafico.ts. Uma cor de destaque só,
 * sem legenda e sem animação. Tocar num ponto (ou usar as setas do teclado) mostra a data e o
 * valor numa linha de texto abaixo; ao abrir, fica marcado o mais recente.
 */
export function Grafico({ pontos, rotuloEixo, visivel, modo = "linha", formatarY = formatarNumero, passos, nota }: Props) {
  const [marcado, setMarcado] = useState<number | null>(null);

  if (!visivel) {
    return (
      <section className="grafico">
        <p className="grafico-eixo">{rotuloEixo}</p>
        <p className="grafico-vazio">{TEXTO_POUCOS_REGISTROS}</p>
      </section>
    );
  }

  const barras = modo === "barras";
  const e = escalaGrafico(pontos, { barras, passos });
  const indice = marcado !== null && marcado < e.pontos.length ? marcado : e.pontos.length - 1;
  const atual = e.pontos[indice];

  // Área de toque de cada ponto: do meio até o vizinho da esquerda ao meio até o da direita.
  const limites = e.pontos.map((p, i) => {
    const antes = i === 0 ? e.area.x0 - 8 : (e.pontos[i - 1]!.cx + p.cx) / 2;
    const depois = i === e.pontos.length - 1 ? e.area.x1 + 8 : (p.cx + e.pontos[i + 1]!.cx) / 2;
    return { x: antes, largura: Math.max(depois - antes, 1) };
  });

  function teclado(ev: KeyboardEvent<SVGSVGElement>) {
    if (ev.key === "ArrowLeft") setMarcado(Math.max(0, indice - 1));
    else if (ev.key === "ArrowRight") setMarcado(Math.min(e.pontos.length - 1, indice + 1));
    else return;
    ev.preventDefault();
  }

  return (
    <section className="grafico">
      <p className="grafico-eixo">{rotuloEixo}</p>
      <svg
        className="grafico-svg"
        viewBox={`0 0 ${LARGURA_GRAFICO} ${ALTURA_GRAFICO}`}
        role="img"
        aria-label={`${rotuloEixo}. Use as setas para percorrer os pontos.`}
        tabIndex={0}
        onKeyDown={teclado}
      >
        {e.ticksY.map((t) => (
          <g key={t.valor}>
            <line className="grade" x1={e.area.x0} x2={e.area.x1} y1={t.py} y2={t.py} />
            <text className="tick" x={e.area.x0 - 6} y={t.py} textAnchor="end" dominantBaseline="middle">
              {formatarY(t.valor)}
            </text>
          </g>
        ))}
        {e.ticksX.map((t) => (
          <text key={t.rotulo + t.px} className="tick" x={t.px} y={e.area.y1 + 16} textAnchor={t.ancora}>
            {t.rotulo}
          </text>
        ))}

        {atual && <line className="guia" x1={atual.cx} x2={atual.cx} y1={e.area.y0} y2={e.area.y1} />}

        {barras ? (
          <>
            {e.pontos.map((p, i) =>
              p.y > 0 ? (
                <rect
                  key={p.x}
                  className={`barra${p.vazado ? " vazada" : ""}${i === indice ? " marcada" : ""}`}
                  x={p.cx - e.larguraBarra / 2}
                  y={p.cy}
                  width={e.larguraBarra}
                  height={Math.max(e.base - p.cy, 0)}
                  rx={2}
                />
              ) : null,
            )}
            {e.pontos.map((p) =>
              p.cyExtra === null ? null : (
                <line
                  key={`p${p.x}`}
                  className="planejado"
                  x1={p.cx - e.larguraFaixa / 2}
                  x2={p.cx + e.larguraFaixa / 2}
                  y1={p.cyExtra}
                  y2={p.cyExtra}
                />
              ),
            )}
          </>
        ) : (
          <>
            <path className="linha" d={e.caminho} />
            {e.pontos.map((p, i) => (
              <circle
                key={`${p.x}:${i}`}
                className={`ponto${p.vazado ? " vazado" : ""}`}
                cx={p.cx}
                cy={p.cy}
                r={i === indice ? 6 : 4}
              />
            ))}
          </>
        )}

        {e.pontos.map((p, i) => (
          <rect
            key={`t${p.x}:${i}`}
            className="toque"
            x={limites[i]!.x}
            y={0}
            width={limites[i]!.largura}
            height={ALTURA_GRAFICO}
            onClick={() => setMarcado(i)}
          />
        ))}
      </svg>
      <p className="grafico-texto" aria-live="polite">
        {atual?.texto ?? " "}
      </p>
      {nota && <p className="grafico-nota">{nota}</p>}
    </section>
  );
}
