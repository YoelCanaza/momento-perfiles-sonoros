import { useEffect, useRef } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { BarraLateral, NavMovil, Reproductor } from './componentes/Estructura'
import Inicio from './paginas/Inicio'
import Momento from './paginas/Momento'
import Creditos from './paginas/Creditos'
import Adn from './paginas/Adn'
import Mapa from './paginas/Mapa'
import Modelo from './paginas/Modelo'
import NoEncontrada from './paginas/NoEncontrada'
import Playlist from './paginas/Playlist'
import QueMomento from './paginas/QueMomento'
import Transicion from './paginas/Transicion'

export default function App() {
  const principal = useRef(null)
  const { pathname } = useLocation()
  // Al cambiar de página, vuelve arriba del panel principal.
  useEffect(() => { principal.current?.scrollTo(0, 0) }, [pathname])

  return (
    <div className="app">
      <BarraLateral />
      <main className="principal" ref={principal}>
        <NavMovil />
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/momento/:id" element={<Momento />} />
          <Route path="/que-momento" element={<QueMomento />} />
          <Route path="/que-momento/:trackId" element={<QueMomento />} />
          <Route path="/playlist" element={<Playlist />} />
          <Route path="/transicion" element={<Transicion />} />
          <Route path="/adn" element={<Adn />} />
          <Route path="/mapa" element={<Mapa />} />
          <Route path="/modelo" element={<Modelo />} />
          <Route path="/creditos" element={<Creditos />} />
          <Route path="*" element={<NoEncontrada />} />
        </Routes>
      </main>
      <Reproductor />
    </div>
  )
}
