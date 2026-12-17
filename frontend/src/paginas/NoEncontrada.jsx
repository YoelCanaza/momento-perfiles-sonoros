import { House } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ACENTO } from '../datos/momentos'

export default function NoEncontrada() {
  return (
    <div className="pagina" style={{ '--tono': ACENTO }}>
      <header className="cabecera">
        <p className="ceja">Error 404</p>
        <h1>Página no encontrada</h1>
        <p className="bajada">Esta dirección no existe en Momento.</p>
        <div className="acciones"><Link to="/" className="boton primario"><House size={18} /> Volver al inicio</Link></div>
      </header>
    </div>
  )
}
