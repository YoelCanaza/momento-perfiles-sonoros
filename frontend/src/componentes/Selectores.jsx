import { Check, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import { useApp } from '../contexto'
import { infoMomento } from '../datos/momentos'

// Los 7 momentos como botones grandes; el elegido toma su color.
export function SelectorMomento({ valor, onCambio, etiqueta = 'Momento', excluir }) {
  const { modelo } = useApp()
  return (
    <div className="selector-momento" role="radiogroup" aria-label={etiqueta}>
      {(modelo?.perfiles ?? []).map((p) => {
        const { color, icono: Icono } = infoMomento(p.id)
        const elegido = p.id === valor
        return (
          <button
            key={p.id}
            role="radio"
            aria-checked={elegido}
            disabled={p.id === excluir}
            className={elegido ? 'elegido' : ''}
            style={{ '--tono': color }}
            onClick={() => onCambio(p.id)}
          >
            <span className="cuadro"><Icono size={18} strokeWidth={2.2} /></span>
            <span className="textos">
              <strong>{p.nombre}</strong>
              <small className="primera-mayuscula">{p.momento}</small>
            </span>
          </button>
        )
      })}
    </div>
  )
}

let cacheGeneros = null
export function useGeneros() {
  const [generos, setGeneros] = useState(cacheGeneros)
  useEffect(() => {
    if (cacheGeneros) return
    api.generos().then((g) => { cacheGeneros = g; setGeneros(g) }).catch(() => setGeneros([]))
  }, [])
  return generos
}

// Chips de los 114 géneros del dataset, agrupados por macrogénero y con filtro de texto.
export function SelectorGeneros({ elegidos, onCambio, max = 12 }) {
  const generos = useGeneros()
  const [filtro, setFiltro] = useState('')

  const grupos = useMemo(() => {
    if (!generos) return []
    const f = filtro.trim().toLowerCase()
    const mapa = new Map()
    for (const g of generos) {
      if (f && !g.genero.includes(f) && !g.macro.toLowerCase().includes(f)) continue
      if (!mapa.has(g.macro)) mapa.set(g.macro, [])
      mapa.get(g.macro).push(g)
    }
    return [...mapa.entries()]
  }, [generos, filtro])

  const alternar = (g) => {
    if (elegidos.includes(g)) onCambio(elegidos.filter((x) => x !== g))
    else if (elegidos.length < max) onCambio([...elegidos, g])
  }

  return (
    <div className="selector-generos">
      <div className="fila-filtro">
        <label className="filtro">
          <Search size={16} aria-hidden="true" />
          <input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Filtrar géneros (rock, latin, jazz…)" aria-label="Filtrar géneros" />
        </label>
        <span className="tenue contador">{elegidos.length}/{max} elegidos</span>
        {elegidos.length > 0 && (
          <button className="enlace-boton" onClick={() => onCambio([])}><X size={14} /> Quitar todos</button>
        )}
      </div>
      {elegidos.length > 0 && (
        <div className="chips elegidos" aria-label="Géneros elegidos">
          {elegidos.map((g) => (
            <button key={g} className="chip activo" onClick={() => alternar(g)} aria-label={`Quitar ${g}`}>
              {g} <X size={13} />
            </button>
          ))}
        </div>
      )}
      <div className="grupos-generos">
        {!generos && <p className="tenue">Cargando géneros…</p>}
        {grupos.map(([macro, lista]) => (
          <div key={macro} className="grupo-genero">
            <h3>{macro}</h3>
            <div className="chips">
              {lista.map((g) => {
                const activo = elegidos.includes(g.genero)
                return (
                  <button
                    key={g.genero}
                    className={`chip ${activo ? 'activo' : ''}`}
                    aria-pressed={activo}
                    disabled={!activo && elegidos.length >= max}
                    onClick={() => alternar(g.genero)}
                  >
                    {activo && <Check size={13} />} {g.genero}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        {generos && grupos.length === 0 && <p className="tenue">Ningún género coincide con "{filtro}".</p>}
      </div>
    </div>
  )
}
