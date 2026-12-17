import { ArrowLeftRight, ArrowRight, Info } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { BotonPlay, Cargando, Insignia, Portada, IconoPlay } from '../componentes/basicos'
import { SelectorGeneros, SelectorMomento } from '../componentes/Selectores'
import { useApp } from '../contexto'
import { estandarizar, valorRasgo } from '../datos/formato'
import { infoMomento } from '../datos/momentos'

// Cómo cambian, paso a paso, los 3 rasgos que más separan a los dos momentos.
// Una línea por rasgo (trazo distinto + etiqueta directa); los puntos llevan el color del
// momento al que pertenece cada canción.
function GraficoRuta({ pasos, desde, hasta }) {
  const { modelo, perfil } = useApp()
  const [activo, setActivo] = useState(null)
  const a = perfil(desde).z
  const b = perfil(hasta).z
  const rasgos = [...modelo.features]
    .sort((f, g) => Math.abs(b[g.id] - a[g.id]) - Math.abs(b[f.id] - a[f.id]))
    .slice(0, 3)
  const zs = pasos.map((c) => {
    const z = estandarizar(c.rasgos, modelo)
    return Object.fromEntries(modelo.features.map((f, i) => [f.id, z[i]]))
  })

  const W = 720, H = 260, izq = 44, der = 120, arr = 16, aba = 34
  const todos = zs.flatMap((z) => rasgos.map((r) => z[r.id]))
  const min = Math.min(-1, Math.floor(Math.min(...todos)))
  const max = Math.max(1, Math.ceil(Math.max(...todos)))
  const x = (i) => izq + (i / (pasos.length - 1)) * (W - izq - der)
  const y = (v) => arr + ((max - v) / (max - min)) * (H - arr - aba)
  const trazos = ['', '7 5', '2 4']
  const marcas = []
  for (let v = min; v <= max; v += 1) marcas.push(v)

  // Etiquetas al final de cada línea, separadas para que no se encimen.
  const finales = rasgos.map((r, k) => ({ k, y: y(zs.at(-1)[r.id]) })).sort((p, q) => p.y - q.y)
  for (let i = 1; i < finales.length; i++) finales[i].y = Math.max(finales[i].y, finales[i - 1].y + 16)
  const yEtiqueta = Object.fromEntries(finales.map((f) => [f.k, f.y]))

  return (
    <figure className="grafico-ruta">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Evolución de ${rasgos.map((r) => r.etiqueta).join(', ')} a lo largo de la transición`}>
        {marcas.map((v) => (
          <g key={v}>
            <line x1={izq} x2={W - der} y1={y(v)} y2={y(v)} className={v === 0 ? 'eje-cero' : 'rejilla'} />
            <text x={izq - 8} y={y(v) + 4} className="marca-eje" textAnchor="end">{v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0'}</text>
          </g>
        ))}
        <text x={izq} y={H - 8} className="marca-eje">Paso 1 · {perfil(desde).nombre}</text>
        <text x={W - der} y={H - 8} className="marca-eje" textAnchor="end">{perfil(hasta).nombre} · paso {pasos.length}</text>
        {activo != null && <line x1={x(activo)} x2={x(activo)} y1={arr} y2={H - aba} className="guia" />}
        {rasgos.map((r, k) => (
          <g key={r.id}>
            <polyline
              points={zs.map((z, i) => `${x(i)},${y(z[r.id])}`).join(' ')}
              className="linea-rasgo"
              strokeDasharray={trazos[k]}
            />
            <text x={W - der + 10} y={yEtiqueta[k] + 4} className="etiqueta-linea">{r.etiqueta}</text>
          </g>
        ))}
        {rasgos.map((r) => zs.map((z, i) => (
          <circle key={`${r.id}-${i}`} cx={x(i)} cy={y(z[r.id])} r={activo === i ? 6 : 4.5}
            fill={infoMomento(pasos[i].perfil).color} className="punto-ruta" />
        )))}
        {pasos.map((c, i) => (
          <rect key={c.id} x={x(i) - (W - izq - der) / (pasos.length - 1) / 2} y={arr} height={H - arr - aba}
            width={(W - izq - der) / (pasos.length - 1)} fill="transparent"
            onPointerEnter={() => setActivo(i)} onPointerLeave={() => setActivo(null)} />
        ))}
      </svg>
      {activo != null && (
        <div className="tooltip-ruta" style={{ left: `${(x(activo) / W) * 100}%` }}>
          <strong>Paso {activo + 1}: {pasos[activo].nombre}</strong>
          {rasgos.map((r) => <span key={r.id}>{r.etiqueta}: {valorRasgo(r.id, pasos[activo].rasgos[r.id])}</span>)}
        </div>
      )}
      <figcaption className="nota">
        Valores estandarizados (0 = promedio del catálogo). Son los 3 rasgos que más separan ambos momentos; el color de cada
        punto es el momento de esa canción.
      </figcaption>
    </figure>
  )
}

export default function Transicion() {
  const { modelo, perfil, setSonando, reproduciendo } = useApp()
  const [params, setParams] = useSearchParams()
  const desde = params.get('desde') ?? 'fiesta'
  const hasta = params.get('hasta') ?? 'calma-profunda'
  const n = Number(params.get('pasos') ?? 8)
  const clave = params.get('generos') ?? ''
  const generos = clave.split(',').filter(Boolean)
  const [pasos, setPasos] = useState(null)

  const actualizar = (cambios) => {
    const nuevo = new URLSearchParams(params)
    for (const [k, v] of Object.entries(cambios)) {
      if (v != null && String(v).length) nuevo.set(k, Array.isArray(v) ? v.join(',') : v)
      else nuevo.delete(k)
    }
    setParams(nuevo, { replace: true })
  }

  useEffect(() => {
    if (!modelo || desde === hasta) return
    let vigente = true
    setPasos(null)
    api.transicion(desde, hasta, n, clave ? clave.split(',') : [])
      .then((r) => { if (vigente) setPasos(r) })
      .catch(() => { if (vigente) setPasos([]) })
    return () => { vigente = false }
  }, [desde, hasta, n, clave, modelo])

  if (!modelo) return <div className="pagina"><Cargando /></div>
  const cA = infoMomento(desde).color
  const cB = infoMomento(hasta).color

  return (
    <div className="pagina" style={{ '--tono': cA, '--tono-b': cB }}>
      <header className="cabecera">
        <p className="ceja">Paso a paso, sin saltos bruscos</p>
        <h1>Transición</h1>
        <p className="bajada">
          Una playlist que pasa de un momento a otro. Trazamos una línea recta entre los centros de los dos momentos en
          el espacio de los 10 rasgos y, en cada paso, elegimos la canción real más cercana.
        </p>
      </header>

      <div className="dos-columnas">
        <section className="panel">
          <h2>Desde</h2>
          <SelectorMomento valor={desde} excluir={hasta} onCambio={(id) => actualizar({ desde: id })} etiqueta="Momento de partida" />
        </section>
        <section className="panel">
          <h2>Hasta</h2>
          <SelectorMomento valor={hasta} excluir={desde} onCambio={(id) => actualizar({ hasta: id })} etiqueta="Momento de llegada" />
        </section>
      </div>

      <section className="panel">
        <div className="fila-controles">
          <label className="control-pasos">
            <span>Pasos: <strong>{n}</strong></span>
            <input type="range" min="5" max="12" value={n} onChange={(e) => actualizar({ pasos: e.target.value })} />
          </label>
          <button className="boton secundario" onClick={() => actualizar({ desde: hasta, hasta: desde })}>
            <ArrowLeftRight size={18} /> Invertir
          </button>
        </div>
        <details className="detalles-generos" open={generos.length > 0}>
          <summary>Limitar a mis géneros <span className="tenue">(opcional{generos.length ? ` · ${generos.length} elegidos` : ''})</span></summary>
          <SelectorGeneros elegidos={generos} onCambio={(g) => actualizar({ generos: g })} />
        </details>
      </section>

      <section>
        <div className="titulo-seccion">
          <h2 className="titulo-transicion">
            {perfil(desde)?.nombre} <ArrowRight aria-hidden="true" /> {perfil(hasta)?.nombre}
          </h2>
          {pasos?.length > 0 && (
            <button className="boton-play md" onClick={() => setSonando(pasos[0])} aria-label="Reproducir desde el primer paso">
              <IconoPlay sonando={reproduciendo(pasos?.[0]?.id)} />
            </button>
          )}
        </div>
        <div className="degradado-ruta" aria-hidden="true" />

        {!pasos ? <Cargando texto="Trazando la ruta…" /> : pasos.length === 0 ? (
          <p className="aviso">No encontramos canciones para esta ruta con esos géneros. Prueba con más géneros.</p>
        ) : (
          <>
            <ol className="ruta">
              {pasos.map((c, i) => (
                <li key={c.id} className="paso-ruta" style={{ '--tono': infoMomento(c.perfil).color }}>
                  <span className="nodo" aria-hidden="true">{i + 1}</span>
                  <Link to={`/que-momento/${c.id}`} className="portada-paso">
                    <Portada cancion={c} tam="100%" redondeo={8} />
                    <BotonPlay cancion={c} />
                  </Link>
                  <strong className="recorte" title={c.nombre}>{c.nombre}</strong>
                  <span className="recorte tenue" title={c.artistas}>{c.artistas}</span>
                  <Insignia perfil={c.perfil} />
                </li>
              ))}
            </ol>
            <section className="panel" style={{ marginTop: 28 }}>
              <h2>Cómo cambia el sonido</h2>
              <GraficoRuta pasos={pasos} desde={desde} hasta={hasta} />
            </section>
            <p className="nota" style={{ marginTop: 14 }}>
              <Info size={14} /> Los pasos intermedios pueden caer en un tercer momento: la ruta cruza la región que hay entre ambos.
              Solo se usan canciones con popularidad ≥ 30 para que sean reconocibles.
            </p>
          </>
        )}
      </section>
    </div>
  )
}
