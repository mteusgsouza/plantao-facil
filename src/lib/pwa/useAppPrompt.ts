'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { now } from '../clock';
import { shouldOfferPush } from '../notifications/pushPrompt';
import { usePushState } from '../notifications/usePushState';
import { installOffer, isPromptDismissed, pickAppPrompt, rememberPromptDismissed, type PromptKind } from './install';
import {
  getInstallServerSnapshot,
  getInstallSnapshot,
  isStandalone,
  promptInstall,
  subscribeInstall,
} from './installPrompt';

const storage = () => (typeof window === 'undefined' ? null : window.localStorage);

/**
 * Qual aviso da casca mostrar agora (instalar ou ativar avisos, A-25 e N-08) e as ações dos botões. Só cola: as regras
 * são `installOffer`, `shouldOfferPush` e `pickAppPrompt` (testadas). Lê o aparelho só depois de montar (sem divergir do SSR).
 */
export function useAppPrompt() {
  const install = useSyncExternalStore(subscribeInstall, getInstallSnapshot, getInstallServerSnapshot);
  const push = usePushState();
  const [device, setDevice] = useState<{ userAgent: string; standalone: boolean } | null>(null);
  const [dismissed, setDismissed] = useState<Record<PromptKind, boolean>>({ install: true, push: true });

  useEffect(() => {
    // Leitura única do aparelho depois de montar: o SSR não tem navigator nem localStorage.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com APIs do navegador, só no cliente.
    setDevice({ userAgent: navigator.userAgent, standalone: isStandalone() });
    setDismissed({ install: isPromptDismissed(storage(), 'install'), push: isPromptDismissed(storage(), 'push') });
  }, []);

  const offer = device ? installOffer({ ...device, ...install }) : 'none';
  const pushOffer =
    !!push.state &&
    shouldOfferPush({
      ...push.state,
      hasKey: !!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      dismissed: dismissed.push,
    });
  const kind = pickAppPrompt({ install: offer, installDismissed: dismissed.install, push: pushOffer });

  const dismiss = useCallback((which: PromptKind) => {
    rememberPromptDismissed(storage(), which, now());
    setDismissed((d) => ({ ...d, [which]: true }));
  }, []);

  return { kind, offer, busy: push.busy, install: promptInstall, enablePush: push.enable, dismiss };
}
