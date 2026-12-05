'use client';

import { useEffect } from 'react';
import { supabaseBrowser } from '../supabase/client';

const INTERVAL_MS = 60_000;

/**
 * Mantém os grupos reais em dia: busca ao montar, ao mudar a sessão, ao voltar o foco e a cada 60 s com a aba
 * visível. `refresh` não lança (erros de rede mantêm o estado).
 */
export function useRemoteGroupsSync(refresh: () => Promise<void>) {
  useEffect(() => {
    const visible = () => document.visibilityState === 'visible';
    const run = () => void refresh();
    run();
    const onFocus = () => visible() && run();
    const timer = window.setInterval(() => visible() && run(), INTERVAL_MS);
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    let unsubscribe = () => {};
    try {
      const { data } = supabaseBrowser().auth.onAuthStateChange(() => run());
      unsubscribe = () => data.subscription.unsubscribe();
    } catch {
      /* Supabase não configurado: só o mock */
    }
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener('focus', onFocus);
      unsubscribe();
    };
  }, [refresh]);
}
