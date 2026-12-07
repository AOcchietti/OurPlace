// Las preguntas del día. Están en preguntas.json para que el archivo SQL se arme solo
// (npm run preguntas-sql). Si agregás preguntas, ponelas AL FINAL: el número de cada una es su posición.
import lista from './preguntas.json'

export const TEMAS: Record<string, string> = {
  nosotros: 'Nosotros',
  sentir: 'Lo que sentimos',
  incomoda: 'Incómoda 🙈',
  pensar: 'Cómo pensás',
  futuro: 'Futuro',
  recuerdos: 'Recuerdos',
  afuera: 'Los de afuera',
  imaginar: 'Imaginate',
  gracias: 'Gratitud',
}

export const PREGUNTAS = (lista as [string, string][]).map(([tema, texto], i) => ({ id: i + 1, tema, texto }))
