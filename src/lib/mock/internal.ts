import { isAvailable } from '../schedule/availability';
import type { MockState } from '../types';

export const fmtName = (s: MockState, id: string) => s.users.find((u) => u.id === id)?.name ?? 'Alguém';

/** Versão com userId (uso interno das actions). */
export function freeMembersForState(s: MockState, groupId: string, startsAt: string, endsAt: string) {
  const rest = s.groups.find((g) => g.id === groupId)?.minRestHours ?? 11;
  return s.members
    .filter((m) => m.groupId === groupId && m.status !== 'pending' && m.onDuty !== false)
    .map((m) => ({
      userId: m.userId,
      available: isAvailable({ userId: m.userId, startsAt, endsAt }, s, { minRestHours: rest }).ok,
    }));
}
