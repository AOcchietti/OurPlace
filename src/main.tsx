import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Acceso } from './components/Acceso'
import { Bienvenida, VistaPrevia } from './components/Bienvenida'
import { Barra } from './components/Barra'
import { Festejos } from './components/Festejos'
import './index.css'
import { Calendario } from './pages/Calendario'
import { Cartas } from './pages/Cartas'
import { Evento } from './pages/Evento'
import { Galeria } from './pages/Galeria'
import { Inicio } from './pages/Inicio'
import { Juegos } from './pages/Juegos'
import { Memory } from './pages/Memory'
import { Planes } from './pages/Planes'
import { Regalos } from './pages/Regalos'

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
            <Route path="/juegos/memory" element={<Memory />} />
            <Route path="/cartas" element={<Cartas />} />
            <Route path="/bienvenida" element={<VistaPrevia />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Barra />
        </HashRouter>
      </Bienvenida>
    </Acceso>
  </StrictMode>,
)
