import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Acceso } from './components/Acceso'
import { Barra } from './components/Barra'
import './index.css'
import { Calendario } from './pages/Calendario'
import { Inicio } from './pages/Inicio'
import { Juegos } from './pages/Juegos'
import { Proximamente } from './pages/Proximamente'
import { Regalos } from './pages/Regalos'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Acceso>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/regalos" element={<Regalos />} />
          <Route path="/calendario" element={<Calendario />} />
          <Route path="/galeria" element={<Proximamente titulo="Galería" />} />
          <Route path="/juegos" element={<Juegos />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Barra />
      </HashRouter>
    </Acceso>
  </StrictMode>,
)
