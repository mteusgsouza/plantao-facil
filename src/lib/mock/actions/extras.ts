import type { ExtraInviteStatus, ExtraRequest, MockState, Period } from '../../types';
import { isAvailable } from '../../schedule/availability';
import { fmtName, freeMembersForState } from '../internal';
import { CURRENT_USER_ID } from '../emptyState';
import { nowIso, notif } from './base';

export interface CreateExtraInput {
  /** yyyy-MM-dd do turno (em grupo real o banco calcula os horários a partir dele). */
  date?: string;
  groupId: string;
  startsAt: string;
  endsAt: string;
  period: Period;
  slots: number;
  note?: string;
  inviteUserIds?: string[];
}
/** Cria a convocação. Sem inviteUserIds, convida todos os membros livres (exceto o criador). */
export function createExtra(s: MockState, id: string, input: CreateExtraInput): MockState {
  const ids =
    input.inviteUserIds ??
    freeMembersForState(s, input.groupId, input.startsAt, input.endsAt)
      .filter((m) => m.available && m.userId !== CURRENT_USER_ID)
      .map((m) => m.userId);
  const extra: ExtraRequest = {
    id,
    groupId: input.groupId,
    createdBy: CURRENT_USER_ID,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    period: input.period,
    slots: input.slots,
    note: input.note,
    invites: ids.map((userId) => ({ userId, status: 'pending' as const })),
    createdAt: nowIso(),
  };
  const g = s.groups.find((x) => x.id === input.groupId);
  return {
    ...s,
    extras: [...s.extras, extra],
    notifications: [
      ...ids.map((userId) =>
        notif({
          userId,
          type: 'extra_invite',
          title: 'Convite para plantão extra',
          body: `${fmtName(s, CURRENT_USER_ID)} convocou você para um extra ${input.period === 'day' ? 'diurno' : 'noturno'} em ${g?.name ?? 'seu grupo'} (${new Date(input.startsAt).toLocaleDateString('pt-BR')}).`,
          link: '/calendario',
        }),
      ),
      ...s.notifications,
    ],
  };
}

/** O usuário já tem outro plantão sobreposto ao extra? */
export const extraOverlap = (s: MockState, ex: ExtraRequest, userId: string) =>
  isAvailable({ userId, startsAt: ex.startsAt, endsAt: ex.endsAt }, s, {
    ignoreShiftIds: [`extra_${ex.id}_${userId}`],
  }).reason === 'overlap';

/** Responde ao convite. Aceitar cria Shift kind 'extra' (id `extra_<extraId>_<userId>`) se ainda houver vaga; recusar/voltar atrás remove-o. */
export function respondExtra(s: MockState, extraId: string, userId: string, status: ExtraInviteStatus): MockState {
  const ex = s.extras.find((x) => x.id === extraId);
  if (!ex || !ex.invites.some((i) => i.userId === userId)) return s;
  const shiftId = `extra_${extraId}_${userId}`;
  const taken = ex.invites.filter((i) => i.status === 'accepted' && i.userId !== userId).length;
  if (status === 'accepted' && taken >= ex.slots) return s; // vagas esgotadas
  if (status === 'accepted' && extraOverlap(s, ex, userId)) return s; // já tem plantão nesse horário
  let shifts = s.shifts.filter((x) => x.id !== shiftId);
  if (status === 'accepted') {
    shifts = [
      ...shifts,
      {
        id: shiftId,
        groupId: ex.groupId,
        originalUserId: userId,
        assignedUserId: userId,
        startsAt: ex.startsAt,
        endsAt: ex.endsAt,
        period: ex.period,
        kind: 'extra',
        status: 'scheduled',
        history: [{ type: 'extra', fromUserId: ex.createdBy, toUserId: userId, at: nowIso() }],
      },
    ];
  }
  return {
    ...s,
    shifts,
    extras: s.extras.map((x) =>
      x.id === extraId ? { ...x, invites: x.invites.map((i) => (i.userId === userId ? { ...i, status } : i)) } : x,
    ),
    notifications:
      status === 'pending'
        ? s.notifications
        : [
            notif({
              userId: ex.createdBy,
              type: 'extra_response',
              title:
                status === 'accepted'
                  ? `${fmtName(s, userId)} aceitou o extra`
                  : `${fmtName(s, userId)} recusou o extra`,
              body: `Plantão extra de ${new Date(ex.startsAt).toLocaleDateString('pt-BR')} (${ex.period === 'day' ? 'diurno' : 'noturno'}).`,
              link: '/gerente/extra',
            }),
            ...s.notifications,
          ],
  };
}
