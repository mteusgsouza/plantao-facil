import { toast } from 'sonner';
import { isRemoteNotificationId, prefsToRpc } from '../groups/mergeNotifications';
import {
  markAllNotificationsReadRemote,
  markNotificationReadRemote,
  saveNotificationPrefsRemote,
} from '../groups/notificationsApi';
import type { ApiResult } from '../groups/rpc';
import type { RemoteSession } from '../groups/sync';
import type { NotificationPrefs } from '../types';

export interface RemoteNotificationDeps {
  /** uuid do usuário com sessão; `null` sem sessão (tudo fica só no aparelho). */
  getAuthUserId: () => string | null;
  refresh: () => Promise<void>;
}

/**
 * Cola do store (A-17): as notificações e as preferências de aviso de quem tem sessão vivem no banco. O store aplica a
 * mudança no estado local na hora (otimista) e estas funções a enviam; se o banco recusar, a próxima busca (já
 * disparada aqui) devolve o estado real. Nos grupos de exemplo (sem sessão) nada vai ao banco.
 */
export function createRemoteNotificationActions(d: RemoteNotificationDeps) {
  const migrated = new Set<string>();
  const settle = async (call: Promise<ApiResult<unknown>>, failMessage?: string): Promise<boolean> => {
    const r = await call;
    if (r.ok) return true;
    if (failMessage) toast.error(failMessage);
    await d.refresh();
    return false;
  };

  return {
    markRead: (id: string): void => {
      if (d.getAuthUserId() && isRemoteNotificationId(id)) void settle(markNotificationReadRemote(id));
    },
    markAllRead: (): void => {
      if (d.getAuthUserId()) void settle(markAllNotificationsReadRemote());
    },
    savePrefs: (patch: Partial<NotificationPrefs>): void => {
      const prefs = prefsToRpc(patch);
      if (d.getAuthUserId() && prefs)
        void settle(saveNotificationPrefsRemote(prefs), 'Não foi possível salvar suas preferências.');
    },
    /** Migração única: sem linha no banco, as preferências do aparelho sobem (uma tentativa por conta e sessão). */
    migratePrefs: async (session: RemoteSession, local: NotificationPrefs): Promise<void> => {
      if (session.snapshot.notificationPrefs !== null || migrated.has(session.authUserId)) return;
      migrated.add(session.authUserId);
      const prefs = prefsToRpc(local);
      if (prefs && (await settle(saveNotificationPrefsRemote(prefs)))) await d.refresh();
    },
  };
}
