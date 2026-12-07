import { computeEventSendAt } from '../../notifications/computeSendAt';
import type { AppNotification, MockState } from '../../types';
import { CURRENT_USER_ID } from '../emptyState';
import { notif, type NotifInput } from './base';

/**
 * Notificação de evento respeitando o horário de silêncio do destinatário: fora da janela vai agora; dentro,
 * `sendAt` é adiado para o fim dela (`computeEventSendAt`). O usuário atual usa `state.prefs`; os demais, o
 * silêncio cadastrado no próprio usuário.
 */
export function quietNotif(s: MockState, input: NotifInput, createdAt: string): AppNotification {
  const user = s.users.find((u) => u.id === input.userId);
  const prefs =
    input.userId === CURRENT_USER_ID || !user
      ? s.prefs
      : { ...s.prefs, quietStart: user.quietStart, quietEnd: user.quietEnd };
  const mine = s.shifts.filter((x) => x.assignedUserId === input.userId);
  return { ...notif(input), sendAt: computeEventSendAt(createdAt, prefs, mine).toISOString() };
}

/** Gerentes do grupo (exceto `exceptUserId`). */
export const managersOf = (s: MockState, groupId: string, exceptUserId?: string): string[] =>
  s.members
    .filter((m) => m.groupId === groupId && m.role === 'manager' && m.userId !== exceptUserId)
    .map((m) => m.userId);
