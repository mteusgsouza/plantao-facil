/**
 * Captura o pedido de instalação do navegador (`beforeinstallprompt`) assim que o módulo carrega, antes de o React
 * montar a tela, e guarda para o botão "Instalar" usar depois (A-25). Também nota o `appinstalled`. Só cola: a regra
 * do que oferecer é `install.ts` (testada). Importado pelo `ServiceWorkerRegister` (layout raiz), então vale em toda página.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface InstallSnapshot {
  hasPrompt: boolean;
  installed: boolean;
}

const SERVER_SNAPSHOT: InstallSnapshot = { hasPrompt: false, installed: false };
let deferred: BeforeInstallPromptEvent | null = null;
let snapshot: InstallSnapshot = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();

function emit(installed = snapshot.installed) {
  snapshot = { hasPrompt: !!deferred, installed };
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Sem isso o Chrome mostra a própria mini barra; o app oferece no momento dele (banner na casca).
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    emit(true);
  });
}

export const subscribeInstall = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const getInstallSnapshot = () => snapshot;
export const getInstallServerSnapshot = () => SERVER_SNAPSHOT;

/** App aberto pela Tela de Início ou em janela própria. */
export const isStandalone = (): boolean =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Abre o pedido nativo (precisa vir de um toque). O pedido só vale uma vez; o navegador pode entregar outro depois. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = deferred;
  if (!event) return 'unavailable';
  deferred = null;
  await event.prompt();
  const { outcome } = await event.userChoice;
  emit(outcome === 'accepted' || snapshot.installed);
  return outcome;
}
