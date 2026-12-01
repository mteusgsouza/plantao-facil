import type { AppNotification, NotificationType } from '../../types';
import { MOCK_NOW } from '../seed';

/** Funções puras (state -> state) usadas pelo store. Podem ser testadas sem React. */

const LOAD_AT = Date.now();
/** "Agora" do mock: 2026-12-01 09:00 + tempo real decorrido desde o carregamento. */
export const nowDate = () => new Date(MOCK_NOW.getTime() + (Date.now() - LOAD_AT));
export const nowIso = () => nowDate().toISOString();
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
