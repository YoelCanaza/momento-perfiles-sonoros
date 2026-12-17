import { Info, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { BotonPlay, Cargando, Insignia, Portada } from '../componentes/basicos'
import { Buscador } from '../componentes/Buscador'
import { useApp } from '../contexto'
import { fmt } from '../datos/formato'
import { ACENTO, infoMomento } from '../datos/momentos'

const RELACION = 0.94 // alto / ancho del lienzo (rango UMAP: 16,9 × 15,8)

// Las coordenadas llegan en 0–1000; el eje y de UMAP crece hacia arriba.
const M = 0.035 // margen interior, para que los bordes y las etiquetas no se corten
const aLienzo = (x, y, w, h) => [(M + (x / 1000) * (1 - 2 * M)) * w, (M + (1 - y / 1000) * (1 - 2 * M)) * h]
const deLienzo = (fx, fy) => [((fx - M) / (1 - 2 * M)) * 1000, (1 - (fy - M) / (1 - 2 * M)) * 1000]

export default function Mapa() {
  const { estado, perfil } = useApp()
  const [meta, setMeta] = useState(null)
  const [puntos, setPuntos] = useState(null)
  const [error, setError] = useState(false)
  const [ocultos, setOcultos] = useState([])
  const [ancho, setAncho] = useState(0)
  const [elegida, setElegida] = useState(null)
  const [vista, setVista] = useState(null) // canción bajo el cursor
  const lienzo = useRef(null)
  const espera = useRef(null)

  useEffect(() => {
    if (estado !== 'listo') return
    Promise.all([api.mapa(), api.mapaPuntos()])
      .then(([m, p]) => { setMeta(m); setPuntos(p) })
      .catch(() => setError(true))
  }, [estado])

  // El lienzo sigue el ancho del contenedor.
  const [nodo, setNodo] = useState(null)
  useEffect(() => {
    if (!nodo) return
    setAncho(Math.floor(nodo.getBoundingClientRect().width))
    const obs = new ResizeObserver(([e]) => setAncho(Math.floor(e.contentRect.width)))
    obs.observe(nodo)
    return () => obs.disconnect()
  }, [nodo])

  const alto = Math.round(ancho * RELACION)

  // Dibujo: primero los momentos grandes, al final los pequeños (para que se vean).
  useEffect(() => {
    const c = lienzo.current
    if (!c || !meta || !puntos || !ancho) return
    const dpr = window.devicePixelRatio || 1
    c.width = ancho * dpr
    c.height = alto * dpr
    const ctx = c.getContext('2d')
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, ancho, alto)
    const n = meta.n
    const inicio = []
    meta.grupos.reduce((acc, g) => { inicio.push(acc); return acc + g.n }, 0)
    const orden = meta.grupos.map((g, k) => k).sort((a, b) => meta.grupos[b].n - meta.grupos[a].n)
    const r = Math.max(0.9, ancho / 900)
    // Ocultos: en gris muy tenue, para conservar la forma del mapa.
    for (const pasada of ['ocultos', 'visibles']) {
      for (const k of orden) {
        const g = meta.grupos[k]
        const oculto = ocultos.includes(g.perfil)
        if ((pasada === 'ocultos') !== oculto) continue
        ctx.fillStyle = oculto ? 'rgb(255 255 255 / 0.05)' : infoMomento(g.perfil).color
        ctx.globalAlpha = oculto ? 1 : 0.55
        for (let i = inicio[k]; i < inicio[k] + g.n; i++) {
          const [px, py] = aLienzo(puntos[i], puntos[n + i], ancho, alto)
          ctx.fillRect(px - r / 2, py - r / 2, r, r)
        }
      }
    }
    ctx.globalAlpha = 1
  }, [meta, puntos, ancho, alto, ocultos])

  const visibles = meta?.grupos.map((g) => g.perfil).filter((p) => !ocultos.includes(p))

  const coordenadas = (e) => {
    const b = lienzo.current.getBoundingClientRect()
    const [x, y] = deLienzo((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height)
    return [Math.min(1000, Math.max(0, x)), Math.min(1000, Math.max(0, y))]
  }

  const buscarCerca = useCallback((x, y) => api.cercaEnMapa(x, y, visibles?.length < 7 ? visibles : undefined), [visibles])

  const mover = (e) => {
    const [x, y] = coordenadas(e)
    clearTimeout(espera.current)
    espera.current = setTimeout(() => {
      buscarCerca(x, y).then((c) => {
        const d = Math.hypot(c.mapa[0] - x, c.mapa[1] - y)
        setVista(d < 18 ? c : null)
      }).catch(() => setVista(null))
    }, 90)
  }
  const salir = () => { clearTimeout(espera.current); setVista(null) }
  const clic = (e) => {
    const [x, y] = coordenadas(e)
    buscarCerca(x, y).then(setElegida).catch(() => {})
  }
  const desdeBuscador = (c) => {
    api.cancion(c.id).then((d) => setElegida({ ...d.cancion, mapa: d.mapa })).catch(() => {})
  }
  const alternar = (id) => setOcultos((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))
  const solo = (id) => setOcultos(meta.grupos.map((g) => g.perfil).filter((p) => p !== id))

  const posicion = (c) => {
    const [px, py] = aLienzo(c.mapa[0], c.mapa[1], ancho, alto)
    return { left: px, top: py }
  }

  return (
    <div className="pagina" style={{ '--tono': elegida ? infoMomento(elegida.perfil).color : ACENTO }}>
      <header className="cabecera">
        <p className="ceja">Las {meta ? fmt(meta.n) : '81 128'} canciones en un plano</p>
        <h1>Mapa sonoro</h1>
        <p className="bajada">
          Cada punto es una canción. Las que suenan parecido quedan cerca. El color es el momento que les asignó el
          modelo; el mapa solo sirve para verlas.
        </p>
      </header>

      {error ? <p className="aviso">No se pudo cargar el mapa.</p> : !meta || !puntos ? <Cargando texto="Dibujando 81 128 canciones…" /> : (
        <>
          <div className="controles-mapa">
            <Buscador compacto alElegir={desdeBuscador} placeholder="Ubica una canción en el mapa…" />
            <div className="leyenda-mapa" role="group" aria-label="Mostrar u ocultar momentos">
              {meta.grupos.map((g) => {
                const { color, icono: Icono } = infoMomento(g.perfil)
                const activo = !ocultos.includes(g.perfil)
                return (
                  <button
                    key={g.perfil}
                    aria-pressed={activo}
                    onClick={() => alternar(g.perfil)}
                    onDoubleClick={() => solo(g.perfil)}
                    title="Clic: mostrar u ocultar · doble clic: solo este"
                  >
                    <span className="muestra-color" style={{ background: activo ? color : 'transparent', borderColor: color }} />
                    <Icono size={14} /> {perfil(g.perfil)?.nombre}
                    <span className="tenue">{fmt(g.n)}</span>
                  </button>
                )
              })}
              {ocultos.length > 0 && <button className="enlace-boton" onClick={() => setOcultos([])}>Mostrar todos</button>}
            </div>
          </div>

          <div className="mapa-y-ficha">
            <div className="lienzo-mapa" ref={setNodo} style={{ height: alto || undefined }}>
              <canvas
                ref={lienzo}
                style={{ width: ancho, height: alto }}
                onPointerMove={mover}
                onPointerLeave={salir}
                onClick={clic}
                role="img"
                aria-label="Mapa UMAP de las canciones coloreadas por momento"
              />
              {ancho > 0 && meta.grupos.filter((g) => !ocultos.includes(g.perfil)).map((g) => {
                const [px, py] = aLienzo(g.x, g.y, ancho, alto)
                return (
                  <span key={g.perfil} className="etiqueta-mapa" style={{
                    left: px, top: py,
                    transform: `translate(${px > ancho - 90 ? '-100%' : px < 90 ? '0' : '-50%'}, -50%)`,
                  }}>
                    {perfil(g.perfil)?.nombre}
                  </span>
                )
              })}
              {vista && ancho > 0 && (
                <div className="tooltip-mapa" style={posicion(vista)}>
                  <strong>{vista.nombre}</strong>
                  <span className="tenue">{vista.artistas}</span>
                  <span>{perfil(vista.perfil)?.nombre} · clic para fijarla</span>
                </div>
              )}
              {elegida && ancho > 0 && (
                <span className="marca-mapa" style={{ ...posicion(elegida), '--tono': infoMomento(elegida.perfil).color }} aria-hidden="true" />
              )}
            </div>

            <aside className="panel ficha-mapa">
              {elegida ? (
                <>
                  <button className="cerrar" onClick={() => setElegida(null)} aria-label="Quitar selección"><X size={16} /></button>
                  <div className="portada-ficha">
                    <Portada cancion={elegida} tam="100%" redondeo={10} />
                    <BotonPlay cancion={elegida} />
                  </div>
                  <strong className="titulo-ficha">{elegida.nombre}</strong>
                  <span className="tenue">{elegida.artistas}</span>
                  <Insignia perfil={elegida.perfil} />
                  <span className="tenue generos-ficha">{elegida.generos.join(', ')}</span>
                  <Link to={`/que-momento/${elegida.id}`} className="boton secundario">Ver por qué</Link>
                </>
              ) : (
                <>
                  <h2>Explora</h2>
                  <p className="tenue">Pasa el cursor sobre el mapa para ver qué canción hay ahí y haz clic para fijarla y escucharla.</p>
                  <p className="tenue">Clic en la leyenda para ocultar un momento; doble clic para ver solo ese.</p>
                </>
              )}
            </aside>
          </div>

          <p className="nota" style={{ marginTop: 16 }}>
            <Info size={14} /> UMAP comprime los 10 rasgos en 2 dimensiones solo para visualizar: el modelo agrupó en las 10.
            Por eso los momentos se tocan en los bordes (silueta 0,17): son regiones de un continuo, no islas separadas.
          </p>
        </>
      )}
    </div>
  )
}
