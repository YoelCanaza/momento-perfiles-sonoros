import { AudioLines, Cpu, Dna, House, ListMusic, Map as MapIcon, Route, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useApp } from '../contexto'
import { infoMomento } from '../datos/momentos'
import { Insignia, Logo, Portada } from './basicos'
import { enlaceSpotify } from '../datos/portadas'
import { apiSpotify } from '../datos/spotify'

const SECCIONES = [
  { a: '/', texto: 'Inicio', icono: House, fin: true },
  { a: '/que-momento', texto: '¿Qué momento es?', icono: Search },
  { a: '/playlist', texto: 'Crear playlist', icono: ListMusic },
  { a: '/transicion', texto: 'Transición', icono: Route },
  { a: '/adn', texto: 'Mi ADN sonoro', icono: Dna },
  { a: '/mapa', texto: 'Mapa sonoro', icono: MapIcon },
  { a: '/modelo', texto: 'Modelo', icono: Cpu },
]

// Barra superior con íconos, solo en pantallas pequeñas (reemplaza la barra lateral).
export function NavMovil() {
  return (
    <nav className="nav-movil" aria-label="Secciones">
      <Logo />
      {SECCIONES.map(({ a, texto, icono: Icono, fin }) => (
        <NavLink key={a} to={a} end={fin} className="enlace-nav" aria-label={texto} title={texto}>
          <Icono size={20} strokeWidth={2.2} />
        </NavLink>
      ))}
    </nav>
  )
}

export function BarraLateral() {
  const { modelo, estado } = useApp()
  return (
    <aside className="lateral">
      <div className="bloque">
        <Logo />
        <nav aria-label="Secciones">
          {SECCIONES.map(({ a, texto, icono: Icono, fin }) => (
            <NavLink key={a} to={a} end={fin} className="enlace-nav">
              <Icono size={20} strokeWidth={2.2} />
              <span>{texto}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="bloque crece">
        <h2 className="titulo-bloque">Los 7 momentos</h2>
        <ul className="lista-momentos">
          {(modelo?.perfiles ?? []).map((p) => {
            const { color, icono: Icono } = infoMomento(p.id)
            return (
              <li key={p.id}>
                <NavLink to={`/momento/${p.id}`} className="momento-mini">
                  <span className="cuadro" style={{ '--tono': color }}>
                    <Icono size={18} strokeWidth={2.2} />
                  </span>
                  <span className="textos">
                    <strong>{p.nombre}</strong>
                    <small>{p.momento}</small>
                  </span>
                </NavLink>
              </li>
            )
          })}
        </ul>
        <div className={`estado-modelo ${estado}`} role="status">
          <span className="punto" />
          {estado === 'listo' && <>Modelo K-Means · k = {modelo.k} · conectado</>}
          {estado === 'cargando' && <>Despertando el servidor…</>}
          {estado === 'error' && <>Sin conexión con el modelo</>}
        </div>
        <NavLink to="/creditos" className="enlace-creditos">Créditos y licencias</NavLink>
      </div>
    </aside>
  )
}

// Barra inferior con el reproductor embebido oficial de Spotify (vista previa de 30 s
// sin sesión; canción completa si el usuario inició sesión en Spotify). Se crea una sola vez
// con la iFrame API y luego solo se le cambia la canción y se le da play.
export function Reproductor() {
  const { sonando, pedido, control, setReproduccion } = useApp()
  const caja = useRef(null)
  const pendiente = useRef(false)
  const [fallo, setFallo] = useState(false)

  // Carga la API al abrir la app, para que el primer clic no tenga que esperarla.
  useEffect(() => { apiSpotify().catch(() => setFallo(true)) }, [])

  useEffect(() => {
    if (!sonando) return
    const uri = `spotify:track:${sonando.id}`
    pendiente.current = true
    if (control.current) {
      control.current.loadUri(uri)
      return
    }
    let vivo = true
    apiSpotify().then((IFrameAPI) => {
      if (!vivo || control.current || !caja.current) return
      const destino = document.createElement('div')
      caja.current.replaceChildren(destino)
      IFrameAPI.createController(destino, { uri, width: '100%', height: 80, theme: 'dark' }, (c) => {
        control.current = c
        // 'ready' llega cada vez que termina de cargar una canción: ahí se le da play.
        c.addListener('ready', () => {
          if (pendiente.current) { pendiente.current = false; c.play() }
        })
        // Estado real del reproductor (sonando / en pausa / terminó), para el ícono de los botones.
        c.addListener('playback_update', ({ data }) => {
          const id = data.playingURI?.split(':').pop() || null
          const termino = data.duration > 0 && data.position >= data.duration
          setReproduccion({ id, pausado: data.isPaused || termino })
        })
      })
    }).catch(() => setFallo(true))
    return () => { vivo = false }
  }, [pedido, sonando, control, setReproduccion])

  const tono = sonando ? infoMomento(sonando.perfil).color : undefined
  return (
    <footer className={`reproductor ${sonando ? '' : 'vacio'}`} style={tono ? { '--tono': tono } : undefined}>
      {sonando ? (
        <div className="ahora">
          <Portada cancion={sonando} tam={56} />
          <div className="textos">
            <strong className="recorte">{sonando.nombre}</strong>
            <span className="recorte tenue">{sonando.artistas}</span>
            <a className="enlace-spotify" href={enlaceSpotify(sonando.id)} target="_blank" rel="noreferrer">Abrir en Spotify</a>
          </div>
          <Insignia perfil={sonando.perfil} />
        </div>
      ) : (
        <span className="aviso-reproductor"><AudioLines size={20} /> Elige una canción para escucharla aquí</span>
      )}
      {fallo && sonando && <span className="tenue">No se pudo cargar el reproductor de Spotify. Usa “Abrir en Spotify”.</span>}
      {/* El contenedor existe siempre: la API reemplaza su contenido por el iframe. */}
      <div className="caja-spotify" ref={caja} hidden={!sonando || fallo} />
    </footer>
  )
}
