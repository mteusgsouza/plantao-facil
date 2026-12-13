'use client';

import { useEffect } from 'react';
import { serviceWorkerUrl } from './serviceWorker';
// Efeito colateral: começa a escutar o `beforeinstallprompt` já no carregamento (A-25).
import './installPrompt';

/** Registra o service worker (offline seguro, A-05) em produção. Não renderiza nada. Push registra o mesmo arquivo. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register(serviceWorkerUrl(true), { scope: '/', updateViaCache: 'none' })
      .catch(() => undefined); // sem service worker o app só perde o offline.
  }, []);
  return null;
}
