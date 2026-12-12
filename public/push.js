// Notificaciones al celular. Lo carga el service worker de la app (ver vite.config.ts).
self.addEventListener('push', (evento) => {
  let datos = {}
  try {
    datos = evento.data ? evento.data.json() : {}
  } catch {
    datos = { cuerpo: evento.data ? evento.data.text() : '' }
  }
  evento.waitUntil(
    self.registration.showNotification(datos.titulo || 'Nuestro rincón', {
      body: datos.cuerpo || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: datos.id,
      renotify: !!datos.id, // si se actualiza (por ejemplo, otro mensaje del chat), que vuelva a sonar
      data: { ruta: datos.ruta || '/' },
    }),
  )
})

// Al tocar la notificación se abre la app en la pantalla que corresponde
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close()
  const ruta = (evento.notification.data && evento.notification.data.ruta) || '/'
  const destino = new URL('/#' + ruta, self.location.origin).href
  evento.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const v of ventanas) {
        if ('focus' in v) {
          await v.focus()
          if ('navigate' in v) await v.navigate(destino).catch(() => {})
          return
        }
      }
      await self.clients.openWindow(destino)
    })(),
  )
})
