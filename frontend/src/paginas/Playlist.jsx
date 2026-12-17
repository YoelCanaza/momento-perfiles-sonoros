import { Check, Copy, Info, Link2, Shuffle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { Cargando, IconoPlay } from '../componentes/basicos'
import { ListaCanciones } from '../componentes/Canciones'
import { SelectorGeneros, SelectorMomento } from '../componentes/Selectores'
import { useApp } from '../contexto'
import { fmt } from '../datos/formato'
import { ACENTO, infoMomento } from '../datos/momentos'

// Copia un texto al portapapeles y muestra "Copiado" un momento.
function useCopiar() {
  const [copiado, setCopiado] = useState(null)
  const copiar = async (clave, texto) => {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(clave)
      setTimeout(() => setCopiado(null), 1800)
    } catch { /* sin permiso de portapapeles */ }
  }
  return [copiado, copiar]
}

export default function Playlist() {
  const { modelo, perfil: buscarPerfil, setSonando, reproduciendo } = useApp()
  const [params, setParams] = useSearchParams()
  const momento = params.get('momento') ?? ''
  const generos = params.get('generos')?.split(',').filter(Boolean) ?? []
  const clave = params.get('generos') ?? ''
  const [semilla, setSemilla] = useState(0)
  const [resultado, setResultado] = useState(null)
  const [copiado, copiar] = useCopiar()

  // Estado en la URL: la playlist se puede compartir con un enlace.
  const actualizar = (cambios) => {
    const nuevo = new URLSearchParams(params)
    for (const [k, v] of Object.entries(cambios)) {
      if (v && v.length) nuevo.set(k, Array.isArray(v) ? v.join(',') : v)
      else nuevo.delete(k)
    }
    setSemilla(0)
    setParams(nuevo, { replace: true })
  }

  useEffect(() => {
    if (!momento || !modelo) return
    let vigente = true
    setResultado(null)
    api.playlist(momento, clave ? clave.split(',') : [], 20, semilla)
      .then((r) => { if (vigente) setResultado(r) })
      .catch(() => { if (vigente) setResultado({ total: 0, canciones: [] }) })
    return () => { vigente = false }
  }, [momento, clave, semilla, modelo])

  const perfil = buscarPerfil(momento)
  const color = momento ? infoMomento(momento).color : ACENTO
  const nombreLista = perfil ? `${perfil.nombre}${generos.length ? ` × ${generos.join(', ')}` : ''}` : ''
  const textoLista = resultado?.canciones.map((c, i) => `${i + 1}. ${c.nombre} — ${c.artistas}`).join('\n') ?? ''

  return (
    <div className="pagina" style={{ '--tono': color }}>
      <header className="cabecera">
        <p className="ceja">Momento × tus géneros</p>
        <h1>Crear playlist</h1>
        <p className="bajada">
          Elige para qué es la música y, si quieres, los géneros que te gustan. El momento lo decide el modelo por
          cómo suena cada canción; tus géneros solo filtran.
        </p>
      </header>

      <section className="panel">
        <h2><span className="paso">1</span> ¿Para qué momento?</h2>
        <SelectorMomento valor={momento} onCambio={(id) => actualizar({ momento: id })} />
      </section>

      <section className="panel">
        <h2><span className="paso">2</span> ¿Qué géneros te gustan? <span className="tenue opcional">opcional</span></h2>
        <p className="tenue">Sin géneros, la playlist sale de todo el catálogo del momento.</p>
        <SelectorGeneros elegidos={generos} onCambio={(g) => actualizar({ generos: g })} />
      </section>

      {!momento ? (
        <p className="aviso">Elige un momento para ver tu playlist.</p>
      ) : (
        <section>
          <div className="cabecera-playlist">
            <div className="portada-lista" style={{ '--foto': `url(${infoMomento(momento).foto})` }} aria-hidden="true" />
            <div className="textos">
              <p className="ceja">Playlist</p>
              <h2 className="titulo-lista">{nombreLista}</h2>
              {resultado && (
                <p className="meta">
                  <strong>{fmt(resultado.canciones.length)} canciones</strong> elegidas entre{' '}
                  {fmt(resultado.total)} que suenan a {perfil?.nombre}
                  {generos.length > 0 && ' y son de tus géneros'} · típicas del momento y populares · una por artista
                </p>
              )}
            </div>
          </div>

          {resultado && resultado.canciones.length > 0 && (
            <div className="barra-acciones">
              <button className="boton-play lg" onClick={() => setSonando(resultado.canciones[0])} aria-label="Reproducir la playlist">
                <IconoPlay sonando={reproduciendo(resultado.canciones?.[0]?.id)} tam={24} />
              </button>
              <button className="boton secundario" onClick={() => setSemilla((s) => s + 1)}>
                <Shuffle size={18} /> Otra mezcla
              </button>
              <button className="boton secundario" onClick={() => copiar('lista', `${nombreLista}\n${textoLista}`)}>
                {copiado === 'lista' ? <Check size={18} /> : <Copy size={18} />} {copiado === 'lista' ? 'Copiada' : 'Copiar lista'}
              </button>
              <button className="boton secundario" onClick={() => copiar('enlace', window.location.href)}>
                {copiado === 'enlace' ? <Check size={18} /> : <Link2 size={18} />} {copiado === 'enlace' ? 'Enlace copiado' : 'Compartir'}
              </button>
            </div>
          )}

          <div style={{ marginTop: 24 }}>
            {!resultado ? <Cargando texto="Armando la playlist…" /> : resultado.canciones.length === 0 ? (
              <p className="aviso">
                Ninguna canción de esos géneros cae en {perfil?.nombre}. Prueba con otros géneros o con otro momento:
                que no haya coincidencias también dice algo de cómo suenan.
              </p>
            ) : (
              <>
                <ListaCanciones canciones={resultado.canciones} mostrarMomento={false} />
                <p className="nota" style={{ marginTop: 16 }}>
                  <Info size={14} /> Momento no crea listas en tu cuenta de Spotify: usa “Copiar lista” o abre cada canción en Spotify.
                </p>
              </>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
