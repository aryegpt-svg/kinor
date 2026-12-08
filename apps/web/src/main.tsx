import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { App } from './App';
import { applyTheme } from './lib/prefs';
import './lib/install';

applyTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline support (real deployments only; sandboxed previews can't register workers).
if ((__KINOR_MODE__ === 'server' || __KINOR_SITE__) && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  // BASE_URL is '/' on the server and './' on the website, which may live under a sub-path such as /kinor/.
  window.addEventListener('load', () => { navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => undefined); });
}
