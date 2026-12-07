// Copia las preguntas de src/lib/preguntas.json al archivo SQL (entre las marcas PREGUNTAS y FIN PREGUNTAS).
// Uso: npm run preguntas-sql
import { readFileSync, writeFileSync } from 'node:fs'

const raiz = new URL('..', import.meta.url)
const preguntas = JSON.parse(readFileSync(new URL('src/lib/preguntas.json', raiz), 'utf8'))
const archivo = new URL('supabase/juegos-y-pregunta-del-dia.sql', raiz)
const sql = readFileSync(archivo, 'utf8')

const texto = (s) => `'${s.replaceAll("'", "''")}'`
const filas = preguntas.map(([tema, pregunta], i) => `  (${i + 1}, ${texto(tema)}, ${texto(pregunta)})`)
const bloque = [
  '-- PREGUNTAS: esta parte se arma sola desde src/lib/preguntas.json con "npm run preguntas-sql"',
  'insert into public.preguntas (id, tema, texto) values',
  filas.join(',\n'),
  'on conflict (id) do update set tema = excluded.tema, texto = excluded.texto;',
  '-- FIN PREGUNTAS',
].join('\n')

const inicio = sql.indexOf('-- PREGUNTAS:')
const fin = sql.indexOf('-- FIN PREGUNTAS')
if (inicio < 0 || fin < 0) throw new Error('No encontré las marcas PREGUNTAS / FIN PREGUNTAS en el SQL')
writeFileSync(archivo, sql.slice(0, inicio) + bloque + sql.slice(fin + '-- FIN PREGUNTAS'.length))
console.log(`Listo: ${preguntas.length} preguntas copiadas al SQL.`)
