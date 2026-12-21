import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import Sobreposicoes from './components/Sobreposicoes.jsx';
import { verificarBackend } from './lib/api.js';
import './estilo.css';

verificarBackend();

// Deixa o site instalável no celular e abrindo mais rápido. A API nunca passa pelo cache (ver public/sw.js).
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js').catch(() => {});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Sobreposicoes />
      <App />
    </BrowserRouter>
  </StrictMode>,
);
