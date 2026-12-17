// Formato numérico en español: separador de miles con espacio fino y coma decimal.
export function fmt(n, dec = 0) {
  if (n == null || Number.isNaN(n)) return '—'
  const signo = n < 0 ? '−' : ''
  const [ent, frac] = Math.abs(n).toFixed(dec).split('.')
  const miles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return signo + miles + (frac ? ',' + frac : '')
}

export function duracion(ms) {
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// Valor de un rasgo en unidades legibles.
export function valorRasgo(id, v) {
  if (id === 'loudness') return `${fmt(v, 1)} dB`
  if (id === 'tempo') return `${fmt(v)} BPM`
  if (id === 'duration_ms') return duracion(v)
  return `${fmt(v * 100)} %`
}

// Estandariza rasgos crudos con el mismo escalador del modelo (log1p + StandardScaler).
export function estandarizar(rasgos, modelo) {
  const { media, escala, log1p } = modelo.escalador
  return modelo.features.map(({ id }, i) => {
    const x = log1p.includes(id) ? Math.log1p(rasgos[id]) : rasgos[id]
    return (x - media[i]) / escala[i]
  })
}

// Frase con los 3 rasgos que más distinguen al momento (mayor |z| del centroide).
export function rasgosDistintivos(z, features, n = 3) {
  return [...features]
    .sort((a, b) => Math.abs(z[b.id]) - Math.abs(z[a.id]))
    .slice(0, n)
    .map(({ id, etiqueta }) => ({ id, etiqueta: etiqueta.toLowerCase(), z: z[id] }))
}
