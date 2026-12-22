import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { shareFromHash } from './domain/share';
import GradeCompartilhada from './views/GradeCompartilhada';
import './styles.css';

// Link de grade compartilhada (#ver=…): mostra só a grade, sem login.
const shared = shareFromHash(location.hash);
createRoot(document.getElementById('root')!).render(<StrictMode>{shared ? <GradeCompartilhada g={shared} /> : <App />}</StrictMode>);

// App instalável e offline. Só no build: no `npm run dev` o cache atrapalharia as mudanças.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* sem offline, segue normal */ }); });
}
