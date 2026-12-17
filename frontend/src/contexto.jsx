import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { api } from './api'

const Contexto = createContext(null)

// Estado global: el modelo cargado (perfiles, escalador, métricas) y la canción en reproducción.
export function ProveedorApp({ children }) {
  const [modelo, setModelo] = useState(null)
  const [estado, setEstado] = useState('cargando') // cargando | listo | error
  const [sonando, setCancion] = useState(null)
  // Cada pedido de reproducción incrementa `pedido`, así volver a pulsar la misma canción también la reproduce.
  const [pedido, setPedido] = useState(0)
  // Controlador del reproductor de Spotify (lo crea <Reproductor />) y su estado real.
  const control = useRef(null)
  const [reproduccion, setReproduccion] = useState({ id: null, pausado: true })
  // Pulsar play en la canción que ya está cargada la pausa o la reanuda; otra canción, la reproduce.
  const setSonando = (c) => {
    if (control.current && sonando?.id === c.id) {
      control.current.togglePlay()
      setReproduccion((r) => ({ ...r, pausado: !r.pausado })) // el ícono cambia al instante; Spotify lo confirma después
      return
    }
    setCancion(c)
    setPedido((n) => n + 1)
  }
  const reproduciendo = (id) => reproduccion.id === id && !reproduccion.pausado

  useEffect(() => {
    let vivo = true
    const intentar = (n) =>
      api.modelo()
        .then((m) => { if (vivo) { setModelo(m); setEstado('listo') } })
        .catch(() => {
          // El servidor gratuito puede tardar 2-3 min en despertar: reintenta durante ~4 min.
          if (vivo && n > 0) setTimeout(() => intentar(n - 1), 5000)
          else if (vivo) setEstado('error')
        })
    intentar(48)
    return () => { vivo = false }
  }, [])

  const perfil = (id) => modelo?.perfiles.find((p) => p.id === id)

  return (
    <Contexto.Provider value={{ modelo, estado, perfil, sonando, setSonando, pedido, control, setReproduccion, reproduciendo }}>
      {children}
    </Contexto.Provider>
  )
}

export const useApp = () => useContext(Contexto)
