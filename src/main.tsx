import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Acceso } from './components/Acceso'
import { Bienvenida, VistaPrevia } from './components/Bienvenida'
import { AvisoEmergente } from './components/AvisoEmergente'
import { Barra } from './components/Barra'
import { Festejos } from './components/Festejos'
import './index.css'
import { Calendario } from './pages/Calendario'
import { Avisos } from './pages/Avisos'
import { Cartas } from './pages/Cartas'
import { Chat } from './pages/Chat'
import { Evento } from './pages/Evento'
import { Galeria } from './pages/Galeria'
import { Inicio } from './pages/Inicio'
import { Juegos } from './pages/Juegos'
import { prepararSonidos } from './lib/sonidos'
import { Ajustes } from './pages/Ajustes'
import { Estadisticas } from './pages/Estadisticas'
import { Perfil } from './pages/Perfil'
import { FondoApp } from './components/FondoFotos'
import { Planes } from './pages/Planes'
import { Preguntas } from './pages/Preguntas'
import { Regalos } from './pages/Regalos'

const PaginaJuego = lazy(() => import('./juegos/paginas'))

prepararSonidos()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Festejos />
    <Acceso>
      <Bienvenida>
        <HashRouter>
          {/* "isolate": el fondo de fotos queda detrás del contenido pero delante del color de la página */}
          <div className="relative isolate">
          <FondoApp />
          <Routes>
            <Route path="/" element={<Inicio />} />
            <Route path="/regalos" element={<Regalos />} />
            <Route path="/calendario" element={<Calendario />} />
            <Route path="/calendario/:id" element={<Evento />} />
            <Route path="/galeria" element={<Galeria />} />
            <Route path="/juegos" element={<Juegos />} />
            <Route path="/juegos/ruleta" element={<Planes />} />
            <Route path="/juegos/podio" element={<Estadisticas />} />
            <Route path="/juegos/memory" element={<Suspense fallback={null}><PaginaJuego cual="memory" /></Suspense>} />
            <Route path="/juegos/tutifruti" element={<Suspense fallback={null}><PaginaJuego cual="tutifruti" /></Suspense>} />
            <Route path="/juegos/cuatro" element={<Suspense fallback={null}><PaginaJuego cual="cuatro" /></Suspense>} />
            <Route path="/juegos/flota" element={<Suspense fallback={null}><PaginaJuego cual="flota" /></Suspense>} />
            <Route path="/juegos/ajedrez" element={<Suspense fallback={null}><PaginaJuego cual="ajedrez" /></Suspense>} />
            <Route path="/juegos/ahorcado" element={<Suspense fallback={null}><PaginaJuego cual="ahorcado" /></Suspense>} />
            <Route path="/juegos/preferis" element={<Suspense fallback={null}><PaginaJuego cual="preferis" /></Suspense>} />
            <Route path="/juegos/conoces" element={<Suspense fallback={null}><PaginaJuego cual="conoces" /></Suspense>} />
            <Route path="/cartas" element={<Cartas />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/avisos" element={<Avisos />} />
            <Route path="/preguntas" element={<Preguntas />} />
            <Route path="/perfil/:quien" element={<Perfil />} />
            <Route path="/ajustes" element={<Ajustes />} />
            <Route path="/bienvenida" element={<VistaPrevia />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Barra />
          <AvisoEmergente />
          </div>
        </HashRouter>
      </Bienvenida>
    </Acceso>
  </StrictMode>,
)
