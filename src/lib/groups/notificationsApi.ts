import { supabaseBrowser } from '../supabase/client';
import { callRpc } from './rpc';

/** Colunas que o app pode ler (o RLS só entrega as já vencidas do próprio usuário). */
const COLUMNS = 'id, group_id, type, title, body, link, send_at, read_at, urgent';

/** Notificações vencidas desde `from` (ISO), as mais novas primeiro (até 200). */
export const selectNotifications = (from: string) =>
  supabaseBrowser()
    .from('notifications')
    .select(COLUMNS)
    .gte('send_at', from)
    .order('send_at', { ascending: false })
    .limit(200);

/** Preferências de aviso do usuário; `data: null` se ainda não há linha. */
export const selectNotificationPrefs = () => supabaseBrowser().from('notification_prefs').select('*').maybeSingle();

export const markNotificationReadRemote = (id: string) => callRpc<null>('mark_notification_read', { p_id: id });

export const markAllNotificationsReadRemote = () => callRpc<null>('mark_all_notifications_read', {});

/** Grava preferências no banco (só as chaves enviadas mudam). Use `prefsToRpc` para montar o objeto. */
export const saveNotificationPrefsRemote = (prefs: Record<string, unknown>) =>
  callRpc<null>('set_notification_prefs', { p_prefs: prefs });

export const savePushSubscriptionRemote = (i: { endpoint: string; p256dh: string; auth: string; userAgent: string }) =>
  callRpc<null>('save_push_subscription', {
    p_endpoint: i.endpoint,
    p_p256dh: i.p256dh,
    p_auth: i.auth,
    p_user_agent: i.userAgent,
  });

export const deletePushSubscriptionRemote = (endpoint: string) =>
  callRpc<null>('delete_push_subscription', { p_endpoint: endpoint });

/** A inscrição deste navegador está guardada no banco? (o RLS só mostra as da própria pessoa) */
export async function hasPushSubscriptionRemote(endpoint: string): Promise<boolean> {
  const { data, error } = await supabaseBrowser()
    .from('push_subscriptions')
    .select('id')
    .eq('endpoint', endpoint)
    .maybeSingle();
  return !error && !!data;
}
