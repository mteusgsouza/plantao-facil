/**
 * Regras puras do Web Push no navegador (A-17): suporte (inclusive o caso do iPhone), conversão da chave VAPID e da
 * inscrição. A cola com o navegador (service worker, permissão) fica em `pushClient.ts`.
 */

/** Corpo do push enviado pela Edge Function `dispatch-notifications` e lido por `public/sw.js`. */
export interface PushPayload {
  id: string;
  title: string;
  body: string;
  /** Caminho interno do app. */
  link: string;
}

/** `unsupported` = o navegador não faz push; `needs_install` = iPhone/iPad fora da Tela de Início; `ready` = pode ativar. */
export type PushSupport = 'unsupported' | 'needs_install' | 'ready';

export interface PushEnvironment {
  userAgent: string;
  /** App aberto pela Tela de Início (`display-mode: standalone` ou `navigator.standalone`). */
  standalone: boolean;
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  hasNotification: boolean;
}

export const isIOS = (userAgent: string): boolean => /iPad|iPhone|iPod/.test(userAgent);

/**
 * No iPhone (iOS 16.4+) o push só existe no app adicionado à Tela de Início; no Safari comum nem o `PushManager`
 * aparece, então o aviso de instalar vem antes de "sem suporte".
 */
export function pushSupport(env: PushEnvironment): PushSupport {
  if (isIOS(env.userAgent) && !env.standalone) return 'needs_install';
  return env.hasServiceWorker && env.hasPushManager && env.hasNotification ? 'ready' : 'unsupported';
}

/** Chave pública VAPID (base64 url-safe) → bytes, no formato que `pushManager.subscribe` pede. */
export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export interface SerializedSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** `PushSubscription.toJSON()` → o que o banco guarda; `null` se faltar algo (ou o endpoint não for https). */
export function serializeSubscription(json: PushSubscriptionJSON): SerializedSubscription | null {
  const { endpoint, keys } = json;
  if (!endpoint?.startsWith('https://') || !keys?.p256dh || !keys.auth) return null;
  return { endpoint, p256dh: keys.p256dh, auth: keys.auth };
}
