// Lo que podés personalizar sin saber programar
export const config = {
  nombreApp: 'Nuestro rincón',
  // Cómo le dice la app al darle la bienvenida
  apodo: 'Gomita',
  // Desde cuándo están juntos (formato AAAA-MM-DD): el contador del inicio arranca acá
  juntosDesde: '2025-06-01',
  // Una fecha especial que se muestra chiquita debajo del contador (formato AAAA-MM-DD)
  cuentaAtras: { fecha: '2026-12-25', texto: 'Navidad' },
  // Decoración de los festejos: 'navidad' (nieve y adornos) o 'normal' (globos y confeti)
  temporada: 'navidad' as 'navidad' | 'normal',
}
