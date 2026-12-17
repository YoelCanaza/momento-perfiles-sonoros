import { Info, Sparkles, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { BarrasRasgos } from '../componentes/BarrasRasgos'
import { Cargando, Insignia, Portada } from '../componentes/basicos'
import { Buscador } from '../componentes/Buscador'
import { ListaCanciones } from '../componentes/Canciones'
import { useApp } from '../contexto'
import { fmt } from '../datos/formato'
import { ACENTO, infoMomento } from '../datos/momentos'

const CLAVE = 'momento.favoritas'
const MINIMO = 3
const MAXIMO = 30

function leerFavoritas() {
  try { return JSON.parse(localStorage.getItem(CLAVE)) ?? [] } catch { return [] }
}

// Reparto entre los 7 momentos: una barra apilada (con separación entre tramos) y la
// lista con nombre, cantidad y porcentaje, para no depender solo del color.
function Reparto({ reparto }) {
  const { perfil } = useApp()
  const presentes = reparto.filter((r) => r.n > 0).sort((a, b) => b.n - a.n)
  return (
    <div className="reparto-adn">
      <div className="barra-apilada" role="img" aria-label={presentes.map((r) => `${perfil(r.perfil).nombre} ${fmt(r.pct)} %`).join(', ')}>
        {presentes.map((r) => (
          <span key={r.perfil} style={{ flexGrow: r.n, background: infoMomento(r.perfil).color }} title={`${perfil(r.perfil).nombre}: ${r.n}`} />
        ))}
      </div>
      <ol className="leyenda-reparto">
        {presentes.map((r) => {
          const { color, icono: Icono } = infoMomento(r.perfil)
          return (
            <li key={r.perfil}>
              <span className="muestra-color" style={{ background: color }} />
              <Link to={`/momento/${r.perfil}`} className="nombre-momento"><Icono size={15} style={{ color }} /> {perfil(r.perfil).nombre}</Link>
              <span className="valor"><strong>{fmt(r.pct)} %</strong> · {r.n} {r.n === 1 ? 'canción' : 'canciones'}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function Resultado({ datos }) {
  const { modelo, perfil } = useApp()
  const centro = perfil(datos.centro)
  const { color } = infoMomento(datos.centro)
  const dominante = [...datos.reparto].sort((a, b) => b.n - a.n)[0]
  const variedad = datos.reparto.filter((r) => r.n > 0).length

  return (
    <>
      <section className="panel resumen-adn" style={{ '--tono': color }}>
        <p className="ceja">Tu ADN sonoro</p>
        <h2 className="frase-adn">
          Tu gusto es <span style={{ color: infoMomento(dominante.perfil).color }}>{fmt(dominante.pct)} % {perfil(dominante.perfil).nombre}</span>
          {variedad > 1 ? ` y se reparte en ${variedad} de los 7 momentos.` : '.'}
        </h2>
        <Reparto reparto={datos.reparto} />
      </section>

      <div className="dos-columnas">
        <section className="panel" style={{ '--tono': color }}>
          <h2>Tu centro sonoro: {centro.nombre}</h2>
          <p className="tenue">
            El promedio de tus canciones en los 10 rasgos. Su momento más cercano es <strong className="texto-claro">{centro.nombre}</strong>{' '}
            (la marca blanca es su centro), aunque tu momento más frecuente sea {perfil(dominante.perfil).nombre}.
          </p>
          <BarrasRasgos features={modelo.features} z={datos.z} referencia={centro.z} color={color} etiquetaRef={`Centro de ${centro.nombre}`} etiquetaBarra="Tu promedio" />
        </section>
        <section className="panel">
          <h2>Cómo se calcula</h2>
          <ol className="pasos-explicados">
            <li>Cada canción ya tiene su momento: el centro de K-Means más cercano en los 10 rasgos estandarizados.</li>
            <li>El reparto cuenta cuántas de tus canciones caen en cada momento.</li>
            <li>Tu centro sonoro es el promedio de sus 10 rasgos estandarizados.</li>
            <li>Las recomendaciones son las canciones más cercanas a ese promedio, dentro de los géneros de tus favoritas y con popularidad ≥ 30.</li>
          </ol>
          <p className="nota"><Info size={14} /> Tus favoritas se guardan solo en este navegador.</p>
        </section>
      </div>

      <section>
        <div className="titulo-seccion">
          <h2>Te pueden gustar</h2>
          <span className="tenue">cerca de tu centro sonoro</span>
        </div>
        <ListaCanciones canciones={datos.recomendadas} />
      </section>
    </>
  )
}

export default function Adn() {
  const { estado } = useApp()
  const [favoritas, setFavoritas] = useState(leerFavoritas)
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(false)

  useEffect(() => { localStorage.setItem(CLAVE, JSON.stringify(favoritas)) }, [favoritas])

  const ids = favoritas.map((c) => c.id).join(',')
  useEffect(() => {
    if (estado !== 'listo' || favoritas.length < MINIMO) { setDatos(null); return }
    let vigente = true
    setCargando(true)
    const t = setTimeout(() => {
      api.adn(ids.split(','))
        .then((r) => { if (vigente) setDatos(r) })
        .catch(() => {})
        .finally(() => { if (vigente) setCargando(false) })
    }, 250)
    return () => { vigente = false; clearTimeout(t) }
  }, [ids, estado, favoritas.length])

  const agregar = (c) => setFavoritas((f) => (f.some((x) => x.id === c.id) || f.length >= MAXIMO ? f : [...f, c]))
  const quitar = (id) => setFavoritas((f) => f.filter((x) => x.id !== id))
  const usarEjemplo = () => api.seleccion().then((s) => setFavoritas(s.canciones.slice(0, 15))).catch(() => {})

  const color = datos ? infoMomento(datos.centro).color : ACENTO

  return (
    <div className="pagina" style={{ '--tono': color }}>
      <header className="cabecera">
        <p className="ceja">Tu gusto, en 7 momentos</p>
        <h1>Mi ADN sonoro</h1>
        <p className="bajada">
          Agrega tus canciones favoritas (mínimo {MINIMO}) y descubre cómo se reparte tu gusto entre los 7 momentos y
          qué más te podría gustar.
        </p>
        <Buscador alElegir={agregar} placeholder="Agrega una canción favorita…" />
      </header>

      <section className="panel">
        <div className="titulo-seccion" style={{ marginBottom: 0 }}>
          <h2>Tus favoritas <span className="tenue contador">{favoritas.length}/{MAXIMO}</span></h2>
          <div className="selector-estilo">
            <button onClick={usarEjemplo}><Sparkles size={14} /> Usar un ejemplo (indie)</button>
            {favoritas.length > 0 && <button onClick={() => setFavoritas([])}><Trash2 size={14} /> Vaciar</button>}
          </div>
        </div>
        {favoritas.length === 0 ? (
          <p className="tenue">Todavía no hay canciones. Búscalas arriba o usa el ejemplo.</p>
        ) : (
          <ul className="favoritas">
            {favoritas.map((c) => (
              <li key={c.id}>
                <Portada cancion={c} tam={40} />
                <span className="textos">
                  <strong className="recorte">{c.nombre}</strong>
                  <span className="recorte tenue">{c.artistas}</span>
                </span>
                <Insignia perfil={c.perfil} />
                <button className="quitar" onClick={() => quitar(c.id)} aria-label={`Quitar ${c.nombre}`}><X size={16} /></button>
              </li>
            ))}
          </ul>
        )}
        {favoritas.length > 0 && favoritas.length < MINIMO && (
          <p className="nota">Agrega {MINIMO - favoritas.length} más para ver tu ADN sonoro.</p>
        )}
      </section>

      {cargando && !datos && <Cargando texto="Leyendo tu ADN sonoro…" />}
      {datos && <Resultado datos={datos} />}
    </div>
  )
}
