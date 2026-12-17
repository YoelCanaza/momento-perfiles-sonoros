// Cliente de la API. En desarrollo Vite redirige /api al backend; en producción
// VITE_API_URL apunta al servidor FastAPI desplegado.
const BASE = import.meta.env.VITE_API_URL ?? ''

async function pedir(ruta, opciones) {
  const r = await fetch(BASE + ruta, opciones)
  if (!r.ok) throw new Error(`${r.status} ${r.statusText}`)
  return r.json()
}

export const api = {
  salud: () => pedir('/api/salud'),
  modelo: () => pedir('/api/modelo'),
  destacadas: (id, n = 12, estilo) =>
    pedir(`/api/momentos/${id}/destacadas?n=${n}${estilo ? `&estilo=${estilo}` : ''}`),
  seleccion: () => pedir('/api/seleccion'),
  populares: (n = 10) => pedir(`/api/populares?n=${n}`),
  buscar: (q, limite = 8) => pedir(`/api/buscar?q=${encodeURIComponent(q)}&limite=${limite}`),
  cancion: (id) => pedir(`/api/canciones/${id}`),
  generos: () => pedir('/api/generos'),
  playlist: (momento, generos = [], n = 20, semilla = 0) =>
    pedir(`/api/playlist?momento=${momento}&n=${n}&semilla=${semilla}${generos.length ? `&generos=${encodeURIComponent(generos.join(','))}` : ''}`),
  transicion: (desde, hasta, pasos = 8, generos = []) =>
    pedir(`/api/transicion?desde=${desde}&hasta=${hasta}&pasos=${pasos}${generos.length ? `&generos=${encodeURIComponent(generos.join(','))}` : ''}`),
  adn: (ids) =>
    pedir('/api/adn', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) }),
  mapa: () => pedir('/api/mapa'),
  mapaPuntos: async () => {
    const r = await fetch(BASE + '/api/mapa/puntos')
    if (!r.ok) throw new Error(`${r.status} ${r.statusText}`)
    return new Uint16Array(await r.arrayBuffer())
  },
  cercaEnMapa: (x, y, perfiles) =>
    pedir(`/api/mapa/cerca?x=${x.toFixed(1)}&y=${y.toFixed(1)}${perfiles ? `&perfiles=${perfiles.join(',')}` : ''}`),
  urlModeloJson: () => BASE + '/api/modelo/json',
  predecir: (rasgos) =>
    pedir('/api/predecir', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rasgos),
    }),
}
