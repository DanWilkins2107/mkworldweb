import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './christmas.css'
import App from './App.tsx'
import { MusicToggle } from './components/MusicToggle'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <MusicToggle />
  </StrictMode>,
)
