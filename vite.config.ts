import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Hace que la web se pueda instalar en el móvil como una app
    VitePWA({
      registerType: 'autoUpdate',
      // Suma al service worker el código de las notificaciones (public/push.js)
      workbox: {
        importScripts: ['push.js'],
        // El motor de ajedrez (casi 2 MB) no se baja al instalar: se guarda la primera vez que se juega contra la compu
        globIgnores: ['stockfish/**'],
        runtimeCaching: [{ urlPattern: /\/stockfish\//, handler: 'CacheFirst', options: { cacheName: 'motor-ajedrez' } }],
      },
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Nuestro rincón',
        short_name: 'Rincón',
        lang: 'es',
        display: 'standalone',
        background_color: '#FDF6F5',
        theme_color: '#FDF6F5',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
})
