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
import { Evento } from './pages/Evento'
import { Galeria } from './pages/Galeria'
import { Inicio } from './pages/Inicio'
import { Juegos } from './pages/Juegos'
import { Estadisticas } from './pages/Estadisticas'
import { Planes } from './pages/Planes'
import { Preguntas } from './pages/Preguntas'
import { Regalos } from './pages/Regalos'

const PaginaJuego = lazy(() => import('./juegos/paginas'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Festejos />
    <Acceso>
      <Bienvenida>
        <HashRouter>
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
            <Route path="/cartas" element={<Cartas />} />
            <Route path="/avisos" element={<Avisos />} />
            <Route path="/preguntas" element={<Preguntas />} />
            <Route path="/bienvenida" element={<VistaPrevia />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Barra />
          <AvisoEmergente />
        </HashRouter>
      </Bienvenida>
    </Acceso>
  </StrictMode>,
)
