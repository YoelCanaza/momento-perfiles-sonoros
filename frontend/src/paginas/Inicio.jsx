import { Clock, ListMusic, Play, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { Cargando } from '../componentes/basicos'
import { Insignia } from '../componentes/basicos'
import { ListaCanciones, TarjetaCancion } from '../componentes/Canciones'
import { useApp } from '../contexto'
import { fmt } from '../datos/formato'
import { infoMomento, momentoSugerido } from '../datos/momentos'

function TarjetaMomento({ perfil }) {
  const { setSonando } = useApp()
  const { color, icono: Icono, lema, foto } = infoMomento(perfil.id)
  const escuchar = async () => {
    const [primera] = await api.destacadas(perfil.id, 1)
    if (primera) setSonando(primera)
  }
  return (
    <Link to={`/momento/${perfil.id}`} className="tarjeta tarjeta-momento" style={{ '--tono': color }}>
      <div className="portada portada-momento con-foto" style={{ '--foto': `url(${foto})` }}>
        <Icono className="icono-fondo" strokeWidth={1.6} aria-hidden="true" />
        <span className="porcentaje">{fmt(perfil.pct, 1)} %</span>
        <button
          className="boton-play md"
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); escuchar() }}
          aria-label={`Escuchar una canción de ${perfil.nombre}`}
          title={`Escuchar una canción de ${perfil.nombre}`}
        >
          <Play size={16} fill="currentColor" strokeWidth={0} style={{ marginLeft: 2 }} />
        </button>
      </div>
      <strong>{perfil.nombre}</strong>
      <span className="tenue primera-mayuscula">{perfil.momento}</span>
      <span className="lema">{lema}</span>
    </Link>
  )
}

export default function Inicio() {
  const { modelo, estado } = useApp()
  const [ahora] = useState(() => new Date())
  const sugerido = momentoSugerido(ahora)
  const [paraAhora, setParaAhora] = useState(null)
  const [seleccion, setSeleccion] = useState(null)

  useEffect(() => {
    if (estado !== 'listo') return
    // Ejemplos con perfil alternativo/indie; si el momento casi no tiene, se usa todo el catálogo.
    api.destacadas(sugerido.id, 6, 'alternativo')
      .then((r) => (r.length >= 4 ? r : api.destacadas(sugerido.id, 6)))
      .then(setParaAhora).catch(() => {})
    api.seleccion().then(setSeleccion).catch(() => {})
  }, [estado, sugerido.id])

  const hora = ahora.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
  const color = infoMomento(sugerido.id).color
  const nombreSugerido = modelo?.perfiles.find((p) => p.id === sugerido.id)?.nombre

  return (
    <div className="pagina" style={{ '--tono': color }}>
      <header className="cabecera">
        <p className="ceja"><Clock size={14} /> Son las {hora} · {sugerido.motivo}: <strong>{nombreSugerido ?? '…'}</strong></p>
        <h1>¿Cuál es tu momento?</h1>
        <p className="bajada">
          {modelo ? fmt(modelo.n_canciones) : '81 128'} canciones agrupadas en 7 momentos solo por cómo suenan,
          sin mirar su género ni su popularidad.
        </p>
        <div className="acciones">
          <Link to="/que-momento" className="boton primario"><Search size={18} /> Descubrir el momento de una canción</Link>
          <Link to="/playlist" className="boton secundario"><ListMusic size={18} /> Crear playlist</Link>
        </div>
      </header>

      {estado !== 'listo' ? <Cargando texto={estado === 'error' ? 'No se pudo conectar con el modelo.' : 'Despertando el servidor gratuito (puede tardar hasta 3 minutos)…'} /> : (
        <>
          <section>
            <div className="titulo-seccion">
              <h2>Los 7 momentos</h2>
              <span className="tenue">ordenados por tamaño</span>
            </div>
            <div className="cuadricula momentos">
              {[...modelo.perfiles].sort((a, b) => b.n - a.n).map((p) => <TarjetaMomento key={p.id} perfil={p} />)}
            </div>
          </section>

          <section className="cifras" aria-label="Cómo se formaron los momentos">
            <div><strong>{fmt(modelo.n_canciones)}</strong><span>canciones únicas</span></div>
            <div><strong>{modelo.features.length}</strong><span>rasgos de audio por canción</span></div>
            <div><strong>{modelo.k}</strong><span>momentos hallados con K-Means</span></div>
            <div><strong>0</strong><span>etiquetas usadas para entrenar: ni género ni popularidad</span></div>
          </section>

          <section>
            <div className="titulo-seccion">
              <h2>Para este momento: {nombreSugerido}</h2>
              <Link to={`/momento/${sugerido.id}`} className="ver-todo">Ver todo</Link>
            </div>
            {paraAhora ? (
              <div className="cuadricula canciones">
                {paraAhora.map((c) => <TarjetaCancion key={c.id} cancion={c} />)}
              </div>
            ) : <Cargando />}
          </section>

          <section>
            <div className="titulo-seccion">
              <h2>Un mismo estilo, cinco momentos</h2>
              <span className="tenue">selección {seleccion?.nombre.toLowerCase()}</span>
            </div>
            {seleccion ? (
              <>
                <p className="tenue" style={{ marginBottom: 12 }}>
                  {fmt(seleccion.canciones.length)} clásicos del rock alternativo e indie. El modelo no los junta en un
                  solo grupo: los reparte según cómo suena cada canción.
                </p>
                <div className="reparto">
                  {Object.entries(seleccion.canciones.reduce((acc, c) => ({ ...acc, [c.perfil]: (acc[c.perfil] ?? 0) + 1 }), {}))
                    .sort((a, b) => b[1] - a[1])
                    .map(([perfil, n]) => <Insignia key={perfil} perfil={perfil} nombre={`${modelo.perfiles.find((p) => p.id === perfil)?.nombre} · ${n}`} />)}
                </div>
                <ListaCanciones canciones={seleccion.canciones.slice(0, 10)} />
              </>
            ) : <Cargando />}
          </section>
        </>
      )}
    </div>
  )
}
