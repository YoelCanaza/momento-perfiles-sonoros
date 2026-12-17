import { valorRasgo } from '../datos/formato'

// Barras divergentes: cuánto se aleja cada rasgo del promedio del catálogo (valor z).
// La barra es la canción (o el momento); la marca blanca opcional es el centro del momento.
export function BarrasRasgos({ features, z, referencia, rasgos, color, etiquetaRef = 'Centro del momento', etiquetaBarra = 'Esta canción' }) {
  const LIM = 2.5
  const pos = (v) => 50 + (Math.max(-LIM, Math.min(LIM, v)) / LIM) * 50
  return (
    <div className="barras-rasgos" style={{ '--tono': color }}>
      <div className="escala" aria-hidden="true">
        <span />
        <span className="trio"><span>← menos</span><span>promedio del catálogo</span><span>más →</span></span>
      </div>
      {features.map(({ id, etiqueta }) => {
        const v = z[id]
        const a = Math.min(pos(0), pos(v))
        const b = Math.max(pos(0), pos(v))
        return (
          <div className="fila-rasgo" key={id}>
            <span className="etiqueta">{etiqueta}</span>
            <div
              className="pista"
              role="img"
              aria-label={`${etiqueta}: ${v >= 0 ? '+' : ''}${v.toFixed(1)} desviaciones respecto al promedio`}
            >
              <div className="barra" style={{ left: `${a}%`, width: `${Math.max(b - a, 0.6)}%` }} />
              {referencia && (
                <div className="marca" style={{ left: `${pos(referencia[id])}%` }} title={etiquetaRef} />
              )}
            </div>
            <span className="valor">{rasgos ? valorRasgo(id, rasgos[id]) : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`}</span>
          </div>
        )
      })}
      {referencia && (
        <p className="leyenda">
          <span className="muestra barra-muestra" /> {etiquetaBarra}
          <span className="muestra marca-muestra" /> {etiquetaRef}
        </p>
      )}
    </div>
  )
}
