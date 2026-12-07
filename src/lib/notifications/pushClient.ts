import { currentAuthUserId } from '../groups/sync';
import {
  deletePushSubscriptionRemote,
  hasPushSubscriptionRemote,
  savePushSubscriptionRemote,
} from '../groups/notificationsApi';
import { serviceWorkerUrl } from '../pwa/serviceWorker';
import { pushSupport, serializeSubscription, urlBase64ToUint8Array, type PushSupport } from './push';

/** Estado dos avisos neste aparelho. `subscribed` = o navegador está inscrito E a inscrição está guardada na conta. */
export interface PushState {
  support: PushSupport;
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
}

export type PushResult = { ok: true } | { ok: false; error: string };

const standalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const support = (): PushSupport =>
  pushSupport({
    userAgent: navigator.userAgent,
    standalone: standalone(),
    hasServiceWorker: 'serviceWorker' in navigator,
    hasPushManager: 'PushManager' in window,
    hasNotification: 'Notification' in window,
  });

const registerWorker = () =>
  navigator.serviceWorker.register(serviceWorkerUrl(process.env.NODE_ENV === 'production'), {
    scope: '/',
    updateViaCache: 'none',
  });

/** Lê o estado atual (não pede permissão nem registra nada além de consultar a inscrição existente). */
export async function readPushState(): Promise<PushState> {
  const s = support();
  if (s !== 'ready') return { support: s, permission: 'unsupported', subscribed: false };
  const permission = Notification.permission;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = await reg?.pushManager.getSubscription();
    return { support: s, permission, subscribed: !!sub && (await hasPushSubscriptionRemote(sub.endpoint)) };
  } catch {
    return { support: s, permission, subscribed: false };
  }
}

/** Pede permissão (precisa vir de um toque), registra o service worker, inscreve no push e guarda na conta. */
export async function enablePush(): Promise<PushResult> {
  if (support() !== 'ready') return { ok: false, error: 'Este aparelho não recebe avisos do app.' };
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!publicKey) return { ok: false, error: 'Os avisos no aparelho ainda não foram configurados.' };
  if (!(await currentAuthUserId())) return { ok: false, error: 'Entre na sua conta para ativar os avisos.' };
  if ((await Notification.requestPermission()) !== 'granted') {
    return { ok: false, error: 'A permissão de notificações foi negada. Libere nas configurações do navegador.' };
  }
  try {
    await registerWorker();
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
    const data = serializeSubscription(sub.toJSON());
    if (!data) throw new Error('Inscrição inválida.');
    const saved = await savePushSubscriptionRemote({ ...data, userAgent: navigator.userAgent });
    if (!saved.ok) {
      await sub.unsubscribe();
      return { ok: false, error: saved.error };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Não foi possível ativar os avisos neste aparelho. Tente de novo.' };
  }
}

/** Desliga os avisos deste aparelho: apaga a inscrição da conta e cancela a do navegador. */
export async function disablePush(): Promise<PushResult> {
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      const removed = await deletePushSubscriptionRemote(sub.endpoint);
      if (!removed.ok) return { ok: false, error: removed.error };
      await sub.unsubscribe();
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Não foi possível desligar os avisos. Tente de novo.' };
  }
}
