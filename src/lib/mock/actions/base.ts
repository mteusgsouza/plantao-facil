import type { AppNotification, NotificationType } from '../../types';
import { now, nowIso as clockIso } from '../../clock';

/** Funções puras (state -> state) usadas pelo store. Podem ser testadas sem React. */

/** "Agora" das actions: o relógio central (`lib/clock`). */
export const nowDate = now;
export const nowIso = clockIso;
export const newId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export interface NotifInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
}
/** Cria uma notificação (não lida, enviada agora). */
export function notif({ userId, type, title, body, link }: NotifInput): AppNotification {
  return { id: newId('n'), userId, type, title, body, sendAt: nowIso(), read: false, link };
}
