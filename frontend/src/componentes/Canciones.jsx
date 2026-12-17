import { Link } from 'react-router-dom'
import { useApp } from '../contexto'
import { duracion } from '../datos/formato'
import { BotonPlay, Insignia, Portada } from './basicos'

// Lista de canciones en formato tabla (título, momento, género, duración).
export function ListaCanciones({ canciones, mostrarMomento = true, numerar = true }) {
  const { sonando, setSonando } = useApp()
  return (
    <ol className={`lista-canciones ${mostrarMomento ? '' : 'sin-momento'}`}>
      <li className="encabezado" aria-hidden="true">
        <span>#</span>
        <span>Título</span>
        {mostrarMomento && <span>Momento</span>}
        <span>Géneros</span>
        <span className="der">Duración</span>
      </li>
      {canciones.map((c, i) => (
        <li
          key={c.id}
          className={`fila ${sonando?.id === c.id ? 'sonando' : ''}`}
          onDoubleClick={() => setSonando(c)}
        >
          <span className="num">
            <span className="indice">{numerar ? i + 1 : ''}</span>
            <BotonPlay cancion={c} tam="sm" />
          </span>
          <span className="titulo">
            <Portada cancion={c} tam={40} />
            <span className="textos">
              <Link to={`/que-momento/${c.id}`} className="nombre">{c.nombre}</Link>
              <span className="artistas">
                {c.explicita && <span className="explicita" title="Letra explícita">E</span>}
                {c.artistas}
              </span>
            </span>
          </span>
          {mostrarMomento && <span><Insignia perfil={c.perfil} /></span>}
          <span className="generos">{c.generos.join(', ')}</span>
          <span className="der tenue">{duracion(c.rasgos.duration_ms)}</span>
        </li>
      ))}
    </ol>
  )
}

// Tarjeta de canción (cuadrícula), con huella grande y botón de reproducir al pasar el cursor.
export function TarjetaCancion({ cancion }) {
  return (
    <Link to={`/que-momento/${cancion.id}`} className="tarjeta">
      <div className="portada">
        <Portada cancion={cancion} tam="100%" redondeo={8} />
        <BotonPlay cancion={cancion} />
      </div>
      <strong className="recorte">{cancion.nombre}</strong>
      <span className="recorte tenue">{cancion.artistas}</span>
    </Link>
  )
}
