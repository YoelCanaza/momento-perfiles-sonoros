// iFrame API oficial de Spotify: un solo reproductor embebido que la app controla
// (cargar otra canción y darle play), para que suene con el primer clic.
// https://developer.spotify.com/documentation/embeds/references/iframe-api
let promesa = null

export function apiSpotify() {
  if (!promesa) {
    promesa = new Promise((resolver, rechazar) => {
      window.onSpotifyIframeApiReady = (IFrameAPI) => resolver(IFrameAPI)
      const s = document.createElement('script')
      s.src = 'https://open.spotify.com/embed/iframe-api/v1'
      s.async = true
      s.onerror = () => { promesa = null; rechazar(new Error('No se pudo cargar el reproductor de Spotify')) }
      document.body.appendChild(s)
    })
  }
  return promesa
}
