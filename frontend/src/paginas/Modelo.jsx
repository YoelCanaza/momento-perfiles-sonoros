import { Ban, Check, Download, FileJson, Info, RotateCcw, ShieldCheck, Upload, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { Cargando } from '../componentes/basicos'
import { Buscador } from '../componentes/Buscador'
import { useApp } from '../contexto'
import { duracion, fmt } from '../datos/formato'
import { predecirLocal, validarModelo } from '../datos/modeloLocal'
import { ACENTO, infoMomento } from '../datos/momentos'

// Controles deslizantes de los 10 rasgos, en sus unidades originales.
const RANGOS = {
  danceability: { min: 0, max: 1, paso: 0.01 },
  energy: { min: 0, max: 1, paso: 0.01 },
  valence: { min: 0, max: 1, paso: 0.01 },
  acousticness: { min: 0, max: 1, paso: 0.01 },
  instrumentalness: { min: 0, max: 1, paso: 0.01 },
  speechiness: { min: 0, max: 1, paso: 0.01 },
  liveness: { min: 0, max: 1, paso: 0.01 },
  loudness: { min: -40, max: 0, paso: 0.5 },
  tempo: { min: 40, max: 220, paso: 1 },
  duration_ms: { min: 30000, max: 600000, paso: 5000 },
}
const mostrar = (id, v) =>
  id === 'loudness' ? `${fmt(v, 1)} dB` : id === 'tempo' ? `${fmt(v)} BPM` : id === 'duration_ms' ? duracion(v) : fmt(v, 2)

function Metricas({ m, k }) {
  const filas = [
    { valor: fmt(m.silueta_muestra, 3), nombre: 'Silueta', ayuda: 'de −1 a 1; mayor es mejor. Modesta: los momentos son regiones de un continuo.' },
    { valor: fmt(m.davies_bouldin, 3), nombre: 'Davies-Bouldin', ayuda: 'menor es mejor: qué tanto se parecen los grupos entre sí.' },
    { valor: fmt(m.calinski_harabasz), nombre: 'Calinski-Harabasz', ayuda: 'mayor es mejor: separación entre grupos frente a dispersión interna.' },
    { valor: fmt(m.estabilidad_ari_min, 3), nombre: 'Estabilidad (ARI mín.)', ayuda: `entre 10 semillas distintas con k = ${k}: casi siempre los mismos grupos.` },
    { valor: fmt(m.ari_macrogenero, 3), nombre: 'ARI vs. macrogénero', ayuda: 'validación externa: cercano a 0, los momentos no copian al género.' },
    { valor: fmt(m.nmi_macrogenero, 3), nombre: 'NMI vs. macrogénero', ayuda: 'información compartida con el género: baja, por diseño.' },
  ]
  return (
    <div className="cifras metricas">
      {filas.map((f) => (
        <div key={f.nombre}>
          <strong>{f.valor}</strong>
          <span className="texto-claro">{f.nombre}</span>
          <span>{f.ayuda}</span>
        </div>
      ))}
    </div>
  )
}

// Mapa de calor de los centros (valores z): divergente, cálido = más que el promedio,
// frío = menos, gris = en el promedio. Cada celda lleva su número.
function MapaCentros({ modelo }) {
  const tono = (v) => {
    const t = Math.min(1, Math.abs(v) / 2)
    const polo = v >= 0 ? '#e0833a' : '#3f8fd8'
    return `color-mix(in oklab, ${polo} ${Math.round(t * 85)}%, var(--superficie-2))`
  }
  return (
    <div className="tabla-calor" role="table" aria-label="Centros de los 7 momentos en valores estandarizados">
      <div className="fila encabezado" role="row">
        <span role="columnheader">Momento</span>
        {modelo.features.map((f) => <span key={f.id} role="columnheader" className="rotulo">{f.etiqueta}</span>)}
      </div>
      {modelo.perfiles.map((p) => {
        const { color, icono: Icono } = infoMomento(p.id)
        return (
          <div className="fila" role="row" key={p.id}>
            <Link role="rowheader" to={`/momento/${p.id}`} className="nombre-momento"><Icono size={15} style={{ color }} /> {p.nombre}</Link>
            {modelo.features.map((f) => (
              <span key={f.id} role="cell" className="celda" style={{ background: tono(p.z[f.id]) }} title={`${p.nombre} · ${f.etiqueta}: ${fmt(p.z[f.id], 2)}`}>
                {Math.abs(p.z[f.id]) < 0.05 ? '0,0' : `${p.z[f.id] > 0 ? '+' : ''}${fmt(p.z[f.id], 1)}`}
              </span>
            ))}
          </div>
        )
      })}
      <p className="leyenda">
        <span className="muestra-calor" style={{ background: tono(-2) }} /> menos que el promedio
        <span className="muestra-calor" style={{ background: tono(0) }} /> promedio
        <span className="muestra-calor" style={{ background: tono(2) }} /> más que el promedio · valores z
      </p>
    </div>
  )
}

function ResultadoPrediccion({ titulo, id, nombre, distancias, nota }) {
  const { color, icono: Icono } = infoMomento(id)
  return (
    <div className="resultado-prueba" style={{ '--tono': color }}>
      <span className="ceja">{titulo}</span>
      <strong className="momento-prueba"><Icono size={22} style={{ color }} /> {nombre}</strong>
      {distancias && <span className="tenue">distancia al centro {fmt(distancias[0].distancia, 2)} · siguiente a {fmt(distancias[1].distancia, 2)}</span>}
      {nota && <span className="tenue">{nota}</span>}
    </div>
  )
}

function Probador({ modelo, local }) {
  const { perfil } = useApp()
  const base = modelo.perfiles.find((p) => p.id === 'melancolia-acustica') ?? modelo.perfiles[0]
  const [rasgos, setRasgos] = useState(() => ({ ...base.medianas }))
  const [origen, setOrigen] = useState(`medianas de ${base.nombre}`)
  const [servidor, setServidor] = useState(null)

  useEffect(() => {
    let vigente = true
    const t = setTimeout(() => {
      api.predecir(rasgos).then((r) => { if (vigente) setServidor(r) }).catch(() => {})
    }, 150)
    return () => { vigente = false; clearTimeout(t) }
  }, [rasgos])

  const enNavegador = local ? predecirLocal(local, rasgos) : null
  const coinciden = enNavegador && servidor && enNavegador.id === servidor.perfil

  return (
    <div className="probador">
      <div className="fila-controles">
        <span className="tenue">Valores iniciales:</span>
        <div className="selector-estilo">
          {modelo.perfiles.map((p) => (
            <button key={p.id} onClick={() => { setRasgos({ ...p.medianas }); setOrigen(`medianas de ${p.nombre}`) }}>{p.nombre}</button>
          ))}
        </div>
      </div>
      <div className="buscador-probador">
        <Buscador compacto placeholder="…o los rasgos de una canción real" alElegir={(c) => { setRasgos({ ...c.rasgos }); setOrigen(`${c.nombre} · ${c.artistas}`) }} />
      </div>
      <p className="nota">Partiendo de: {origen}</p>

      <div className="probador-cuerpo">
        <div className="deslizadores">
          {modelo.features.map((f) => {
            const r = RANGOS[f.id]
            const v = Math.min(r.max, Math.max(r.min, rasgos[f.id]))
            return (
              <label key={f.id} className="deslizador">
                <span className="etiqueta">{f.etiqueta}</span>
                <input type="range" min={r.min} max={r.max} step={r.paso} value={v}
                  onChange={(e) => setRasgos((x) => ({ ...x, [f.id]: Number(e.target.value) }))} />
                <span className="valor">{mostrar(f.id, rasgos[f.id])}</span>
              </label>
            )
          })}
        </div>
        <div className="resultados-prueba">
          {servidor ? (
            <ResultadoPrediccion titulo="Modelo del servidor (.joblib del notebook)" id={servidor.perfil} nombre={perfil(servidor.perfil)?.nombre} distancias={servidor.distancias} />
          ) : <Cargando texto="Consultando…" />}
          {enNavegador && (
            <>
              <ResultadoPrediccion titulo="Tu modelo JSON (calculado en el navegador)" id={enNavegador.id} nombre={enNavegador.nombre} distancias={enNavegador.distancias} />
              {servidor && (
                <p className={`coincidencia ${coinciden ? 'si' : 'no'}`}>
                  {coinciden ? <Check size={16} /> : <X size={16} />}
                  {coinciden ? 'Ambos modelos asignan el mismo momento.' : 'Los modelos no coinciden: el JSON cargado es distinto al del servidor.'}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function CargaJson({ modelo, local, setLocal }) {
  const [error, setError] = useState(null)
  const entrada = useRef(null)
  const ids = useMemo(() => modelo.features.map((f) => f.id), [modelo])

  const leer = async (archivo) => {
    setError(null)
    if (!archivo) return
    if (archivo.size > 1_000_000) { setError('El archivo pesa más de 1 MB: no parece un modelo exportado.'); return }
    try {
      const json = JSON.parse(await archivo.text())
      setLocal({ ...validarModelo(json, ids), archivo: archivo.name })
    } catch (e) {
      setError(e instanceof SyntaxError ? 'El archivo no es un JSON válido.' : e.message)
    }
  }

  return (
    <div className="carga-json">
      <div className="acciones">
        <a className="boton secundario" href={api.urlModeloJson()} download="modelo_perfiles.json"><Download size={18} /> Descargar el modelo (JSON)</a>
        <button className="boton primario" onClick={() => entrada.current?.click()}><Upload size={18} /> Cargar un modelo JSON</button>
        <input ref={entrada} type="file" accept=".json,application/json" hidden onChange={(e) => { leer(e.target.files[0]); e.target.value = '' }} />
      </div>
      <label
        className="zona-carga"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); leer(e.dataTransfer.files[0]) }}
      >
        <FileJson size={22} aria-hidden="true" />
        <span>O suelta aquí un <code>modelo_perfiles.json</code> exportado por el notebook</span>
      </label>
      {error && <p className="coincidencia no"><X size={16} /> {error}</p>}
      {local && (
        <div className="ficha-json">
          <p><Check size={16} className="ok" /> <strong>{local.archivo}</strong> · {local.algoritmo} con k = {local.k} · {local.features.length} variables
            {local.fecha && ` · exportado el ${local.fecha}`}
            {local.versiones['scikit-learn'] && ` · scikit-learn ${local.versiones['scikit-learn']}`}</p>
          <p className="tenue">Grupos: {local.perfiles.map((p) => p.nombre).join(', ')}.</p>
          <button className="enlace-boton" onClick={() => setLocal(null)}><RotateCcw size={14} /> Volver solo al modelo del servidor</button>
        </div>
      )}
      <ul className="seguridad">
        <li><ShieldCheck size={16} /> El JSON solo trae números (medias, escalas y centros): se valida y se usa en tu navegador, no se sube al servidor.</li>
        <li><Ban size={16} /> No se aceptan <code>.joblib</code> ni <code>.pkl</code>: son <em>pickle</em> y abrirlos puede ejecutar código.</li>
      </ul>
    </div>
  )
}

export default function Modelo() {
  const { modelo } = useApp()
  const [local, setLocal] = useState(null)
  if (!modelo) return <div className="pagina"><Cargando /></div>

  return (
    <div className="pagina" style={{ '--tono': ACENTO }}>
      <header className="cabecera">
        <p className="ceja">Lo que hay detrás</p>
        <h1>Modelo</h1>
        <p className="bajada">
          K-Means con k = {modelo.k}, entrenado en el notebook del proyecto sobre {fmt(modelo.n_canciones)} canciones y
          10 rasgos de audio. Sin etiquetas: ni el género ni la popularidad entraron al entrenamiento.
        </p>
      </header>

      <section>
        <div className="titulo-seccion"><h2>Métricas</h2><span className="tenue">calculadas en el notebook</span></div>
        <Metricas m={modelo.metricas} k={modelo.k} />
      </section>

      <div className="dos-columnas">
        <section className="panel">
          <h2>Cómo decide</h2>
          <ol className="tuberia">
            <li><strong>10 rasgos de audio</strong><span>{modelo.features.map((f) => f.etiqueta).join(', ')}</span></li>
            <li><strong>log1p a la duración</strong><span>reduce la cola de canciones muy largas</span></li>
            <li><strong>StandardScaler</strong><span>cada rasgo con media 0 y desviación 1</span></li>
            <li><strong>K-Means (k = {modelo.k})</strong><span>asigna el centro más cercano · n_init = 10 · semilla 42</span></li>
          </ol>
        </section>
        <section className="panel">
          <h2>Qué no usa</h2>
          <ul className="excluidas">
            <li><X size={16} /> <strong>Género</strong> (<code>track_genre</code>): solo se usa después, para validar (ARI, NMI).</li>
            <li><X size={16} /> <strong>Popularidad</strong>: solo para ordenar recomendaciones.</li>
            <li><X size={16} /> <strong>Tonalidad, modo, compás y letra explícita</strong>: categóricas; la distancia entre sus valores no tiene sentido.</li>
          </ul>
          <p className="tenue">
            Entrenado con scikit-learn {modelo.versiones['scikit-learn']}, Python {modelo.versiones.python}.{' '}
            <a className="enlace-spotify" href={modelo.dataset} target="_blank" rel="noreferrer">Dataset en Hugging Face</a>
          </p>
        </section>
      </div>

      <section className="panel">
        <h2>Los centros de los 7 momentos</h2>
        <p className="tenue">Cada fila es un centro: cuánto se aleja cada rasgo del promedio del catálogo, en desviaciones estándar.</p>
        <MapaCentros modelo={modelo} />
      </section>

      <section className="panel">
        <h2>Pruébalo</h2>
        <p className="tenue">Mueve los rasgos y mira qué momento asigna el modelo. Si cargas un modelo JSON, se compara con el del servidor.</p>
        <Probador modelo={modelo} local={local} />
      </section>

      <section className="panel">
        <h2>Cargar un modelo propio</h2>
        <p className="tenue">
          El notebook exporta el modelo también en JSON. Descárgalo, vuelve a entrenar en Colab con otro k o cárgalo tal
          cual: la app lo valida y lo usa para clasificar en el probador de arriba.
        </p>
        <CargaJson modelo={modelo} local={local} setLocal={setLocal} />
      </section>

      <p className="nota" style={{ marginTop: 24 }}>
        <Info size={14} /> El servidor usa el mismo <code>.joblib</code> exportado por el notebook. La predicción con el JSON coincide
        con la del pipeline en las {fmt(modelo.n_canciones)} canciones (comprobado al construir la app).
      </p>
    </div>
  )
}
