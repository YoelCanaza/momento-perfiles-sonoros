// Modelo cargado desde un JSON exportado por el notebook (`modelo_perfiles.json`).
// Se valida y se usa en el navegador: no se ejecuta código del archivo (a diferencia de un
// .joblib/pickle) ni se envía al servidor.

export const slug = (texto) =>
  String(texto).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replaceAll(' ', '-')

const esNumero = (v) => typeof v === 'number' && Number.isFinite(v)
const vectorDe = (v, n, nombre) => {
  if (!Array.isArray(v) || v.length !== n || !v.every(esNumero)) {
    throw new Error(`"${nombre}" debe ser una lista de ${n} números.`)
  }
  return v
}

export function validarModelo(json, featuresEsperadas) {
  if (!json || typeof json !== 'object') throw new Error('El archivo no contiene un objeto JSON.')
  const { features, scaler_mean: media, scaler_scale: escala, centroides_escalados: centros, perfiles } = json
  if (!Array.isArray(features) || features.length === 0) throw new Error('Falta la lista "features".')
  const faltan = featuresEsperadas.filter((f) => !features.includes(f))
  if (faltan.length) throw new Error(`Faltan variables que la app sabe medir: ${faltan.join(', ')}.`)
  if (features.length !== featuresEsperadas.length) throw new Error(`El modelo debe usar exactamente ${featuresEsperadas.length} variables.`)
  const d = features.length
  vectorDe(media, d, 'scaler_mean')
  vectorDe(escala, d, 'scaler_scale')
  if (escala.some((s) => s <= 0)) throw new Error('"scaler_scale" debe tener valores positivos.')
  if (!Array.isArray(centros) || centros.length < 2 || centros.length > 30) throw new Error('"centroides_escalados" debe tener entre 2 y 30 centros.')
  centros.forEach((c, i) => vectorDe(c, d, `centroides_escalados[${i}]`))
  const log1p = Array.isArray(json.log1p) ? json.log1p.filter((f) => features.includes(f)) : []
  const nombres = centros.map((_, i) => {
    const p = perfiles?.[String(i)]
    return { nombre: String(p?.nombre ?? `Grupo ${i + 1}`).slice(0, 60), momento: String(p?.momento ?? '').slice(0, 80) }
  })
  return {
    features, media, escala, centros, log1p, perfiles: nombres,
    k: centros.length,
    algoritmo: String(json.algoritmo ?? 'KMeans').slice(0, 40),
    fecha: String(json.fecha ?? '').slice(0, 20),
    versiones: json.versiones && typeof json.versiones === 'object' ? json.versiones : {},
  }
}

// Mismo cálculo que el pipeline: log1p → (x − media) / escala → centro más cercano.
export function predecirLocal(modelo, rasgos) {
  const z = modelo.features.map((f, i) => {
    const x = modelo.log1p.includes(f) ? Math.log1p(rasgos[f]) : rasgos[f]
    return (x - modelo.media[i]) / modelo.escala[i]
  })
  const distancias = modelo.centros
    .map((c, k) => ({ k, distancia: Math.hypot(...c.map((v, i) => v - z[i])) }))
    .sort((a, b) => a.distancia - b.distancia)
  const k = distancias[0].k
  return { k, ...modelo.perfiles[k], id: slug(modelo.perfiles[k].nombre), distancias }
}
