import { Pause, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../contexto'
import { estandarizar } from '../datos/formato'
import { infoMomento, MOMENTOS } from '../datos/momentos'
import { portadaDe } from '../datos/portadas'

// Logo de Momento: un anillo de 7 arcos, uno por momento (guiño al modelo circumplejo).
export function Anillo({ tam = 32 }) {
  const ids = Object.keys(MOMENTOS)
  const r = 19
  const C = 2 * Math.PI * r
  const paso = 360 / ids.length
  const arco = (C * (paso - 9)) / 360
  return (
    <svg width={tam} height={tam} viewBox="0 0 48 48" aria-hidden="true">
      {ids.map((id, i) => (
        <circle
          key={id}
          cx="24" cy="24" r={r}
          fill="none"
          stroke={MOMENTOS[id].color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${arco} ${C - arco}`}
          transform={`rotate(${i * paso - 90} 24 24)`}
        />
      ))}
    </svg>
  )
}

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="Momento, inicio">
      <Anillo />
      <span>momento</span>
    </Link>
  )
}

// "Huella" de una canción: portada generada con sus 10 rasgos estandarizados
// (una barra por rasgo, la altura es su valor z). Reemplaza la carátula del álbum.
export function Huella({ rasgos, perfil, tam = 48, redondeo }) {
  const { modelo } = useApp()
  const color = infoMomento(perfil).color
  const z = modelo && rasgos ? estandarizar(rasgos, modelo) : Array(10).fill(0)
  const n = z.length
  const ancho = 100 / (n * 1.6)
  return (
    <div
      className="huella"
      style={{ width: tam, height: tam, '--tono': color, borderRadius: redondeo ?? Math.max(4, tam / 12) }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {z.map((v, i) => {
          const h = 12 + (Math.max(-2.5, Math.min(2.5, v)) + 2.5) * 14
          return (
            <rect
              key={i}
              x={8 + i * ancho * 1.6 + ancho * 0.3}
              y={92 - h}
              width={ancho}
              height={h}
              rx={ancho / 2}
            />
          )
        })}
      </svg>
    </div>
  )
}

// Portada real del álbum (oEmbed de Spotify); mientras carga o si falla, muestra la huella.
export function Portada({ cancion, tam = 48, redondeo }) {
  const [url, setUrl] = useState(null)
  const [fallo, setFallo] = useState(false)
  useEffect(() => {
    let vivo = true
    portadaDe(cancion.id).then((u) => { if (vivo) setUrl(u) })
    return () => { vivo = false }
  }, [cancion.id])
  const r = redondeo ?? Math.max(4, (typeof tam === 'number' ? tam : 200) / 12)
  if (!url || fallo) return <Huella rasgos={cancion.rasgos} perfil={cancion.perfil} tam={tam} redondeo={r} />
  return (
    <img
      className="portada-img"
      src={url}
      alt={`Portada de ${cancion.album ?? cancion.nombre}`}
      loading="lazy"
      onError={() => setFallo(true)}
      style={{ width: tam, height: tam, borderRadius: r }}
    />
  )
}

export function Insignia({ perfil, nombre, enlace = true }) {
  const { perfil: buscarPerfil } = useApp()
  const { color, icono: Icono } = infoMomento(perfil)
  const texto = nombre ?? buscarPerfil(perfil)?.nombre ?? perfil
  const contenido = (
    <>
      <Icono size={13} strokeWidth={2.4} style={{ color }} />
      {texto}
    </>
  )
  return enlace
    ? <Link to={`/momento/${perfil}`} className="insignia">{contenido}</Link>
    : <span className="insignia">{contenido}</span>
}

// Ícono del botón: pausa mientras esa canción suena; play en cualquier otro caso.
export function IconoPlay({ sonando, tam = 16 }) {
  return sonando
    ? <Pause size={tam} fill="currentColor" strokeWidth={0} />
    : <Play size={tam} fill="currentColor" strokeWidth={0} style={{ marginLeft: tam > 16 ? 3 : 2 }} />
}

export function BotonPlay({ cancion, tam = 'md', etiqueta }) {
  const { setSonando, sonando, reproduciendo } = useApp()
  const activo = sonando?.id === cancion.id
  const suena = reproduciendo(cancion.id)
  const texto = suena ? `Pausar ${cancion.nombre}` : (etiqueta ?? `Escuchar ${cancion.nombre}`)
  return (
    <button
      className={`boton-play ${tam} ${activo ? 'activo' : ''} ${suena ? 'sonando' : ''}`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSonando(cancion) }}
      aria-label={texto}
      title={texto}
    >
      <IconoPlay sonando={suena} tam={tam === 'lg' ? 24 : 16} />
    </button>
  )
}

export function Cargando({ texto = 'Cargando…' }) {
  return (
    <div className="cargando" role="status">
      <span className="pulso" />
      {texto}
    </div>
  )
}
