import { CloudRain, Dumbbell, Laptop, Laugh, MicVocal, Moon, PartyPopper } from 'lucide-react'

// Identidad visual de cada momento. El orden y los nombres vienen del modelo (notebook);
// aquí solo se fija el color para fondo oscuro, el ícono y un texto corto.
// Colores: mismos tonos que el notebook; Fiesta y En vivo se oscurecieron un poco para
// fondo oscuro (paleta validada: banda de luminosidad 0,48–0,70 y contraste ≥ 3:1).
export const MOMENTOS = {
  fiesta: {
    color: '#d48a00',
    icono: PartyPopper,
    lema: 'Alta positividad y bailable',
  },
  intensidad: {
    color: '#ec4647',
    icono: Dumbbell,
    lema: 'Máxima energía y volumen',
  },
  'enfoque-electronico': {
    color: '#6a4ce2',
    icono: Laptop,
    lema: 'Sin voz, ritmo constante',
  },
  'calma-profunda': {
    color: '#00b894',
    icono: Moon,
    lema: 'Muy acústica y suave',
  },
  'melancolia-acustica': {
    color: '#257de0',
    icono: CloudRain,
    lema: 'Acústica, con voz y tranquila',
  },
  'en-vivo': {
    color: '#df729f',
    icono: MicVocal,
    lema: 'Se escucha al público',
  },
  'palabra-hablada': {
    color: '#008a17',
    icono: Laugh,
    lema: 'Más voz hablada que música',
  },
}

export const ACENTO = '#3ee09a'

// Foto de cada momento (Wikimedia Commons, licencias libres; créditos en /creditos).
export const fotoMomento = (id) => (MOMENTOS[id] ? `/momentos/${id}.jpg` : null)

export function infoMomento(id) {
  const base = MOMENTOS[id] ?? { color: ACENTO, icono: PartyPopper, lema: '' }
  return { ...base, foto: fotoMomento(id) }
}

// Sugerencia según la hora del día (heurística de la interfaz, no del modelo).
export function momentoSugerido(fecha = new Date()) {
  const h = fecha.getHours()
  const finDeSemana = [5, 6].includes(fecha.getDay())
  if (h < 6) return { id: 'calma-profunda', motivo: 'de madrugada' }
  if (h < 9) return { id: 'intensidad', motivo: 'para arrancar el día' }
  if (h < 13) return { id: 'enfoque-electronico', motivo: 'para concentrarte' }
  if (h < 16) return { id: 'melancolia-acustica', motivo: 'para la sobremesa' }
  if (h < 19) return { id: 'enfoque-electronico', motivo: 'para terminar pendientes' }
  if (h < 23) return finDeSemana
    ? { id: 'fiesta', motivo: 'es fin de semana' }
    : { id: 'melancolia-acustica', motivo: 'para bajar el ritmo' }
  return { id: 'calma-profunda', motivo: 'antes de dormir' }
}
