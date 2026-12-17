import { ListMusic } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { BarrasRasgos } from '../componentes/BarrasRasgos'
import { Cargando, IconoPlay } from '../componentes/basicos'
import { ListaCanciones } from '../componentes/Canciones'
import { useApp } from '../contexto'
import { fmt, rasgosDistintivos } from '../datos/formato'
import { infoMomento } from '../datos/momentos'

function VistaMomento({ id }) {
  const { modelo, perfil: buscarPerfil, setSonando, reproduciendo } = useApp()
  const perfil = buscarPerfil(id)
  const [canciones, setCanciones] = useState(null)
  const [estilo, setEstilo] = useState('alternativo')

  useEffect(() => {
    if (!perfil) return
    api.destacadas(id, 20, estilo === 'alternativo' ? 'alternativo' : undefined)
      .then((r) => {
        // Si el momento casi no tiene canciones alternativas (p. ej. Palabra hablada), muestra todo.
        if (estilo === 'alternativo' && r.length < 5) setEstilo('todo')
        else setCanciones(r)
      })
      .catch(() => setCanciones([]))
  }, [id, perfil, estilo])

  const cambiarEstilo = (e) => { if (e !== estilo) { setCanciones(null); setEstilo(e) } }

  if (!modelo) return <div className="pagina"><Cargando /></div>
  if (!perfil) return <div className="pagina"><header className="cabecera"><h1>Momento no encontrado</h1></header></div>

  const { color, icono: Icono, lema, foto } = infoMomento(id)
  const distintivos = rasgosDistintivos(perfil.z, modelo.features)

  return (
    <div className="pagina" style={{ '--tono': color }}>
      <header className="cabecera cabecera-con-portada">
        <div className="portada-grande portada-momento con-foto" style={{ '--foto': `url(${foto})` }}>
          <Icono className="icono-fondo" strokeWidth={1.5} aria-hidden="true" />
        </div>
        <div>
          <p className="ceja">Momento</p>
          <h1 className="titulo-xl">{perfil.nombre}</h1>
          <p className="bajada primera-mayuscula">{perfil.momento} · {lema.toLowerCase()}</p>
          <p className="meta">
            <strong>{fmt(perfil.n)} canciones</strong> · {fmt(perfil.pct, 1)} % del catálogo ·
            popularidad mediana {fmt(perfil.popularidad_mediana)}/100
          </p>
        </div>
      </header>

      <div className="barra-acciones">
        <button
          className="boton-play lg"
          onClick={() => canciones?.[0] && setSonando(canciones[0])}
          aria-label={`Escuchar ${perfil.nombre}`}
          disabled={!canciones?.length}
        >
          <IconoPlay sonando={reproduciendo(canciones?.[0]?.id)} tam={24} />
        </button>
        <Link to={`/playlist?momento=${id}`} className="boton secundario"><ListMusic size={18} /> Crear playlist con este momento</Link>
      </div>

      <div className="dos-columnas">
        <section className="panel">
          <h2>Qué lo distingue</h2>
          <p className="tenue">
            Comparado con el resto del catálogo, tiene{' '}
            {distintivos.map((d, i) => (
              <span key={d.id}>
                <strong className="texto-claro">{d.z > 0 ? 'más' : 'menos'} {d.etiqueta}</strong>
                {i < distintivos.length - 2 ? ', ' : i === distintivos.length - 2 ? ' y ' : '.'}
              </span>
            ))}{' '}
            Cada barra es el centro del momento; la cifra de la derecha es la mediana de sus canciones.
          </p>
          <BarrasRasgos features={modelo.features} z={perfil.z} rasgos={perfil.medianas} color={color} />
        </section>

        <section className="panel">
          <h2>Géneros que viven aquí</h2>
          <p className="tenue">
            Qué parte de cada género cayó en este momento. El género <strong className="texto-claro">no se usó</strong> para
            agruparlas: el modelo solo escuchó los rasgos de audio.
          </p>
          <ul className="generos-barras">
            {perfil.generos_top.map((g) => (
              <li key={g.genero}>
                <span className="nombre-genero">{g.genero}</span>
                <span className="pista"><span className="barra" style={{ width: `${g.pct_del_genero}%` }} /></span>
                <span className="valor">{fmt(g.pct_del_genero)} %</span>
              </li>
            ))}
          </ul>
          <p className="nota">
            Ejemplo: el {fmt(perfil.generos_top[0]?.pct_del_genero)} % de las canciones de <em>{perfil.generos_top[0]?.genero}</em> quedó
            en {perfil.nombre}.
          </p>
        </section>
      </div>

      <section>
        <div className="titulo-seccion">
          <h2>Canciones representativas</h2>
          <div className="selector-estilo" role="group" aria-label="Estilo de las canciones">
            <button aria-pressed={estilo === 'alternativo'} onClick={() => cambiarEstilo('alternativo')}>Alternativo / indie</button>
            <button aria-pressed={estilo === 'todo'} onClick={() => cambiarEstilo('todo')}>Todo el catálogo</button>
          </div>
        </div>
        <p className="tenue" style={{ margin: '-6px 0 14px', fontSize: 13 }}>Cerca del centro del momento y populares · una por artista</p>
        {canciones ? <ListaCanciones canciones={canciones} mostrarMomento={false} /> : <Cargando />}
      </section>
    </div>
  )
}

export default function Momento() {
  const { id } = useParams()
  return <VistaMomento key={id} id={id} />
}
