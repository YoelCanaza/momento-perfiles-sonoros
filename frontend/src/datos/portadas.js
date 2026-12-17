// Portadas de álbum desde el oEmbed público de Spotify (permite CORS).
// Las imágenes se muestran desde el CDN de Spotify, sin modificarlas ni descargarlas al proyecto,
// y siempre junto a un enlace a la canción en Spotify.
const cache = new Map() // id -> Promise<string|null>
const cola = []
let activas = 0
const MAX_SIMULTANEAS = 4

function siguiente() {
  if (activas >= MAX_SIMULTANEAS || !cola.length) return
  const { id, resolver } = cola.shift()
  activas++
  fetch(`https://open.spotify.com/oembed?url=https://open.spotify.com/track/${id}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => resolver(d?.thumbnail_url ?? null))
    .catch(() => resolver(null))
    .finally(() => { activas--; siguiente() })
}

export function portadaDe(id) {
  if (!cache.has(id)) {
    cache.set(id, new Promise((resolver) => { cola.push({ id, resolver }); siguiente() }))
  }
  return cache.get(id)
}

export const enlaceSpotify = (id) => `https://open.spotify.com/track/${id}`
