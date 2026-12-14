import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import './index.css'

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', () => {
    try {
      const last = Number(sessionStorage.getItem('ammaji_chunk_reload') || 0);
      if (Date.now() - last > 10000) {
        sessionStorage.setItem('ammaji_chunk_reload', String(Date.now()));
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
)
