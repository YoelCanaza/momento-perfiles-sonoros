import { Search, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { Insignia, Portada } from './basicos'

// Buscador con sugerencias mientras se escribe (canción o artista), navegable con teclado.
// Con `alElegir`, entrega la canción elegida en lugar de abrir su página.
export function Buscador({ autoFocus = false, compacto = false, alElegir, placeholder = 'Busca una canción o artista…' }) {
  const [q, setQ] = useState('')
  const [resultados, setResultados] = useState([])
  const [abierto, setAbierto] = useState(false)
  const [activo, setActivo] = useState(-1)
  const navegar = useNavigate()
  const idLista = useId()
  const caja = useRef(null)

  useEffect(() => {
    const texto = q.trim()
    if (texto.length < 2) return
    let vigente = true
    const t = setTimeout(() => {
      api.buscar(texto, 8).then((r) => { if (vigente) { setResultados(r); setActivo(-1) } }).catch(() => {})
    }, 180)
    return () => { vigente = false; clearTimeout(t) }
  }, [q])

  useEffect(() => {
    const cerrar = (e) => { if (!caja.current?.contains(e.target)) setAbierto(false) }
    document.addEventListener('pointerdown', cerrar)
    return () => document.removeEventListener('pointerdown', cerrar)
  }, [])

  const elegir = (c) => {
    setAbierto(false)
    setQ('')
    if (alElegir) alElegir(c)
    else navegar(`/que-momento/${c.id}`)
  }

  const teclas = (e) => {
    if (!resultados.length || q.trim().length < 2) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setActivo((a) => (a + 1) % resultados.length) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActivo((a) => (a <= 0 ? resultados.length - 1 : a - 1)) }
    if (e.key === 'Enter') elegir(resultados[Math.max(activo, 0)])
    if (e.key === 'Escape') setAbierto(false)
  }

  const mostrar = abierto && q.trim().length >= 2
  const lista = mostrar ? resultados : []

  return (
    <div className={`buscador ${compacto ? 'compacto' : ''}`} ref={caja}>
      <label className="campo">
        <Search size={compacto ? 18 : 22} aria-hidden="true" />
        <input
          type="search"
          value={q}
          autoFocus={autoFocus}
          placeholder={placeholder}
          onChange={(e) => { setQ(e.target.value); setAbierto(true) }}
          onFocus={() => setAbierto(true)}
          onKeyDown={teclas}
          role="combobox"
          aria-expanded={mostrar}
          aria-controls={idLista}
          aria-label="Buscar canción o artista"
        />
        {q && (
          <button className="limpiar" onClick={() => setQ('')} aria-label="Borrar búsqueda">
            <X size={18} />
          </button>
        )}
      </label>
      {mostrar && (
        <ul className="sugerencias" id={idLista} role="listbox">
          {lista.length === 0 && <li className="vacio">Sin resultados para "{q}"</li>}
          {lista.map((c, i) => (
            <li
              key={c.id}
              role="option"
              aria-selected={i === activo}
              className={i === activo ? 'activa' : ''}
              onPointerDown={(e) => { e.preventDefault(); elegir(c) }}
              onPointerEnter={() => setActivo(i)}
            >
              <Portada cancion={c} tam={40} />
              <span className="textos">
                <strong className="recorte">{c.nombre}</strong>
                <span className="recorte tenue">{c.artistas}</span>
              </span>
              <Insignia perfil={c.perfil} enlace={false} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
