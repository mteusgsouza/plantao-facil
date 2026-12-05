'use client';

import { useSyncExternalStore } from 'react';
import { now, startOfMinute } from './clock';

/**
 * "Agora" para a interface: atualiza a cada minuto e ao voltar o foco/visibilidade da aba.
 * No servidor (e na primeira renderização de hidratação) devolve `PRERENDER_NOW`, um valor fixo: o Next 16 com
 * `cacheComponents` não deixa chamar `new Date()` ao pré-renderizar, e valores diferentes gerariam hydration mismatch.
 * Quem consome só deve usar o valor real depois de `enabled` (o store passa `hydrated`).
 */
export const PRERENDER_NOW = new Date(0);

const listeners = new Set<() => void>();
let snapshot: Date | null = null;

function refresh() {
  const next = startOfMinute(now());
  if (snapshot && snapshot.getTime() === next.getTime()) return;
  snapshot = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const timer = window.setInterval(refresh, 60_000);
  const onVisible = () => document.visibilityState === 'visible' && refresh();
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', onVisible);
  refresh();
  return () => {
    listeners.delete(listener);
    window.clearInterval(timer);
    window.removeEventListener('focus', refresh);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

const getSnapshot = (): Date => (snapshot ??= startOfMinute(now()));
const getServerSnapshot = (): Date => PRERENDER_NOW;

export function useNow(enabled: boolean): Date {
  const live = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return enabled ? live : PRERENDER_NOW;
}
