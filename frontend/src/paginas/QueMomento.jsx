import { Info } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { BarrasRasgos } from '../componentes/BarrasRasgos'
import { BotonPlay, Cargando, Huella, Portada } from '../componentes/basicos'
import { enlaceSpotify } from '../datos/portadas'
import { Buscador } from '../componentes/Buscador'
import { ListaCanciones, TarjetaCancion } from '../componentes/Canciones'
import { useApp } from '../contexto'
import { fmt } from '../datos/formato'
import { ACENTO, infoMomento } from '../datos/momentos'

function Cercania({ distancias, elegido }) {
  const { perfil } = useApp()
  const minimo = distancias[0].distancia
  return (
    <ol className="cercania">
      {distancias.map(({ perfil: id, distancia }) => {
        const { color, icono: Icono } = infoMomento(id)
        return (
          <li key={id} className={id === elegido ? 'elegido' : ''} style={{ '--tono': color }}>
            <Link to={`/momento/${id}`} className="nombre-momento">
              <Icono size={16} style={{ color }} /> {perfil(id)?.nombre}
            </Link>
            <span className="pista"><span className="barra" style={{ width: `${(minimo / distancia) * 100}%` }} /></span>
            <span className="valor">{fmt(distancia, 2)}</span>
          </li>
        )
      })}
    </ol>
  )
}

// Página de resultado: toma el color del momento asignado a la canción.
function Resultado({ trackId }) {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    api.cancion(trackId).then(setDatos).catch(() => setError(true))
  }, [trackId])

  return (
    <div className="pagina" style={{ '--tono': datos ? infoMomento(datos.cancion.perfil).color : ACENTO }}>
      <div className="buscador-superior"><Buscador compacto /></div>
      {error ? <p className="aviso">No encontramos esa canción en el catálogo.</p> : <DetalleResultado datos={datos} />}
    </div>
  )
}

function DetalleResultado({ datos }) {
  const { modelo, perfil: buscarPerfil } = useApp()
  if (!datos || !modelo) return <Cargando texto="Escuchando la canción…" />

  const { cancion, z, distancias, similares } = datos
  const perfil = buscarPerfil(cancion.perfil)
  const { color, icono: Icono } = infoMomento(cancion.perfil)
  const segundo = buscarPerfil(distancias[1].perfil)

  return (
    <>
      <section className="resultado-hero">
        <div className="portada-hero">
          <Portada cancion={cancion} tam="100%" redondeo={12} />
          <BotonPlay cancion={cancion} tam="lg" />
        </div>
        <div className="textos-hero">
          <p className="ceja">Esta canción suena a</p>
          <h1 className="titulo-xl momento-hero">
            <Icono strokeWidth={2.2} style={{ color }} aria-hidden="true" /> {perfil.nombre}
          </h1>
          <p className="bajada primera-mayuscula">Ideal para: {perfil.momento}</p>
          <p className="cancion-hero">
            <strong>{cancion.nombre}</strong> · {cancion.artistas} ·{' '}
            <a className="enlace-spotify" href={enlaceSpotify(cancion.id)} target="_blank" rel="noreferrer">Abrir en Spotify</a>
          </p>
          <div className="huella-sonora">
            <Huella rasgos={cancion.rasgos} perfil={cancion.perfil} tam={44} />
            <span><strong>Huella sonora</strong><br />sus 10 rasgos, una barra por rasgo</span>
          </div>
          <div className="chips">
            {cancion.generos.map((g) => <span key={g} className="chip">{g}</span>)}
          </div>
          <p className="nota"><Info size={14} /> Sus géneros se muestran solo como referencia: el modelo decidió únicamente con los 10 rasgos de audio.</p>
        </div>
      </section>

      <div className="dos-columnas">
        <section className="panel">
          <h2>Por qué {perfil.nombre}</h2>
          <p className="tenue">
            Cada barra muestra cuánto se aleja la canción del promedio del catálogo; la marca blanca es el
            centro de {perfil.nombre}. Cuanto más coinciden, más típica es la canción de ese momento.
          </p>
          <BarrasRasgos features={modelo.features} z={z} referencia={perfil.z} rasgos={cancion.rasgos} color={color} />
        </section>

        <section className="panel">
          <h2>Qué tan cerca está de cada momento</h2>
          <p className="tenue">
            K-Means asigna el momento cuyo centro está más cerca. Aquí está la distancia a los 7 centros: el
            segundo más cercano es <strong className="texto-claro">{segundo.nombre}</strong>.
          </p>
          <Cercania distancias={distancias} elegido={cancion.perfil} />
          <p className="nota">Distancia euclidiana en los 10 rasgos estandarizados (menor = más cerca).</p>
        </section>
      </div>

      <section>
        <div className="titulo-seccion">
          <h2>Suenan parecido</h2>
          <span className="tenue">las canciones más cercanas en los 10 rasgos, de cualquier género</span>
        </div>
        <ListaCanciones canciones={similares} />
      </section>
    </>
  )
}

export default function QueMomento() {
  const { trackId } = useParams()
  const { estado } = useApp()
  const [populares, setPopulares] = useState(null)

  useEffect(() => {
    if (!trackId && estado === 'listo' && !populares) api.seleccion().then((s) => setPopulares(s.canciones.slice(0, 12))).catch(() => {})
  }, [trackId, estado, populares])

  if (trackId) return <Resultado key={trackId} trackId={trackId} />

  return (
    <div className="pagina" style={{ '--tono': ACENTO }}>
          <header className="cabecera">
            <p className="ceja">Clasificador de momentos</p>
            <h1>¿Qué momento es?</h1>
            <p className="bajada">Busca una canción y el modelo te dice para qué momento suena, y por qué.</p>
            <Buscador autoFocus />
          </header>
          <section>
            <div className="titulo-seccion"><h2>O prueba con una de estas</h2></div>
            {populares ? (
              <div className="cuadricula canciones">
                {populares.map((c) => <TarjetaCancion key={c.id} cancion={c} />)}
              </div>
            ) : <Cargando />}
          </section>
    </div>
  )
}
