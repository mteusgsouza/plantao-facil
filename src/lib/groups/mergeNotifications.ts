import { hhmmFromTime } from '../auth/profile';
import { CURRENT_USER_ID } from '../mock/seed';
import type { AppNotification, NotificationPrefs } from '../types';
import type { NotificationPrefsRow, NotificationRow } from './rows';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Notificação do banco tem id uuid; as do mock (`n_…`) são locais. */
export const isRemoteNotificationId = (id: string): boolean => UUID.test(id);

/** Linha do banco no formato do app (o RLS só entrega as do usuário logado: vira `u1`). */
export function toAppNotification(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    userId: CURRENT_USER_ID,
    type: row.type,
    title: row.title,
    body: row.body,
    sendAt: new Date(row.send_at).toISOString(),
    read: row.read_at !== null,
    // Só caminho interno do app (o banco também confere): nunca navega para fora.
    ...(row.link && row.link.startsWith('/') && !row.link.startsWith('//') ? { link: row.link } : {}),
  };
}

/** As do banco substituem as da mesclagem anterior; as locais (exemplo) ficam. Sem busca (`undefined`) nada muda. */
export function mergeNotifications(local: AppNotification[], rows: NotificationRow[] | undefined): AppNotification[] {
  if (!rows) return local;
  return [...local.filter((n) => !isRemoteNotificationId(n.id)), ...rows.map(toAppNotification)];
}

/** Preferências do banco por cima das locais (as do Google Agenda continuam locais). Sem linha: as locais valem. */
export function toPrefs(current: NotificationPrefs, row: NotificationPrefsRow | null | undefined): NotificationPrefs {
  if (!row) return current;
  return {
    ...current,
    quietStart: hhmmFromTime(row.quiet_start, current.quietStart),
    quietEnd: hhmmFromTime(row.quiet_end, current.quietEnd),
    dayShiftReminder: row.day_shift_reminder,
    nightShiftReminder: row.night_shift_reminder,
    allowUrgent: row.allow_urgent,
    postNightSilence: row.post_night_silence,
  };
}

const SERVER_KEYS = [
  'quietStart',
  'quietEnd',
  'dayShiftReminder',
  'nightShiftReminder',
  'allowUrgent',
  'postNightSilence',
] as const;

/** Só as preferências que o servidor guarda (sem as do Google Agenda); `null` se o patch não toca nenhuma. */
export function prefsToRpc(patch: Partial<NotificationPrefs>): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  for (const k of SERVER_KEYS) if (patch[k] !== undefined) out[k] = patch[k];
  return Object.keys(out).length ? out : null;
}
