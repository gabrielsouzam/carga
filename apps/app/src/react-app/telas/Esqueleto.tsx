/**
 * Espaço reservado enquanto a resposta não chega: blocos no formato do conteúdo, pulsando.
 * Só aparece depois de um instante (CSS), para não piscar quando a resposta é rápida.
 */
export function Esqueleto({ linhas = 4, titulo = false }: { linhas?: number; titulo?: boolean }) {
  return (
    <div className="esqueleto" role="status" aria-live="polite">
      <span className="visualmente-oculto">Carregando…</span>
      {titulo && (
        <div className="esqueleto-topo" aria-hidden="true">
          <span className="esqueleto-bloco esqueleto-titulo" />
          <span className="esqueleto-bloco esqueleto-subtitulo" />
        </div>
      )}
      <ul className="esqueleto-lista" aria-hidden="true">
        {Array.from({ length: linhas }, (_, i) => (
          <li key={i} className="esqueleto-linha" style={{ animationDelay: `${i * 90}ms` }}>
            <span className="esqueleto-bloco esqueleto-nome" style={{ width: `${62 - (i % 3) * 12}%` }} />
            <span className="esqueleto-bloco esqueleto-meta" />
          </li>
        ))}
      </ul>
    </div>
  );
}
