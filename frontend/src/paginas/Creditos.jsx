import { useEffect, useState } from 'react'
import { ACENTO } from '../datos/momentos'

// Atribución de los recursos de terceros (obligatoria para CC BY y CC BY-SA).
export default function Creditos() {
  const [fotos, setFotos] = useState(null)
  useEffect(() => {
    fetch('/momentos/creditos.json').then((r) => r.json()).then(setFotos).catch(() => setFotos({}))
  }, [])
  return (
    <div className="pagina" style={{ '--tono': ACENTO }}>
      <header className="cabecera">
        <p className="ceja">Atribución</p>
        <h1>Créditos</h1>
        <p className="bajada">Recursos de terceros usados en Momento y sus licencias.</p>
      </header>

      <section className="panel creditos">
        <h2>Fotos de los momentos</h2>
        <p className="tenue">Wikimedia Commons. Se muestran con un tinte de color; las licencias CC BY-SA aplican también a esa versión.</p>
        <ul>
          {fotos && Object.entries(fotos).map(([id, f]) => (
            <li key={id}>
              <img src={`/momentos/${f.archivo}`} alt="" />
              <span>
                <strong>{f.titulo}</strong><br />
                {f.autor} · {f.licencia} · <a href={f.fuente} target="_blank" rel="noreferrer">ver en Wikimedia Commons</a>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel creditos">
        <h2>Música, portadas y datos</h2>
        <ul className="texto">
          <li>Portadas de álbum y reproductor: <strong>Spotify</strong> (oEmbed y reproductor embebido oficiales). Cada canción enlaza a Spotify.</li>
          <li>Datos: Pandya, M. (2023). <em>Spotify Tracks Dataset</em>. Hugging Face (licencia BSD).</li>
          <li>Modelo: K-Means entrenado con scikit-learn (Pedregosa et al., 2011) en el notebook del proyecto.</li>
          <li>Tipografía Figtree (SIL Open Font License) · íconos Lucide (licencia ISC).</li>
        </ul>
        <p className="nota">Momento es un proyecto académico (Aprendizaje de Máquina, UNA Puno) sin relación con Spotify.</p>
      </section>
    </div>
  )
}
