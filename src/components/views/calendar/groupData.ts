import { firstName } from '@/lib/format';
import { shiftsForGroupDay, staffingForDay, userById, type StaffingSlot } from '@/lib/mock/selectors';
import type { MockState, Period, Shift, User } from '@/lib/types';

export interface RosterPerson {
  shift: Shift;
  user: User | undefined;
  /** falta / atestado */
  absent: boolean;
  mine: boolean;
  /** "no lugar de X" (troca) */
  replaced?: string;
  /** Tooltip pronto: nome + situação. */
  title: string;
}

export interface RosterSlot {
  people: RosterPerson[];
  staffing: StaffingSlot;
}

/** Escalados de um dia do grupo, separados por período (ausentes por último). Helper local da visão do grupo. */
export function rosterForDay(
  state: MockState,
  groupId: string,
  date: Date,
  currentUserId: string,
): Record<Period, RosterSlot> {
  const shifts = shiftsForGroupDay(state, groupId, date).filter((s) => s.status !== 'cancelled');
  const staffing = staffingForDay(state, groupId, date);
  const build = (period: Period): RosterSlot => {
    const people = shifts
      .filter((s) => s.period === period)
      .map<RosterPerson>((shift) => {
        const user = userById(state, shift.assignedUserId);
        const absent = shift.status === 'absent' || shift.status === 'medical_leave';
        const orig = shift.originalUserId !== shift.assignedUserId ? userById(state, shift.originalUserId) : undefined;
        const replaced = orig && shift.kind === 'regular' ? firstName(orig.name) : undefined;
        const bits = [
          absent ? (shift.status === 'absent' ? 'falta' : 'atestado') : null,
          shift.kind === 'extra' ? 'extra' : null,
          replaced ? `no lugar de ${replaced}` : null,
        ].filter(Boolean);
        return {
          shift,
          user,
          absent,
          mine: shift.assignedUserId === currentUserId,
          replaced,
          title: `${user?.name ?? '?'}${bits.length ? ` · ${bits.join(' · ')}` : ''}`,
        };
      })
      .sort((a, b) => Number(a.absent) - Number(b.absent));
    return { people, staffing: staffing[period] };
  };
  return { day: build('day'), night: build('night') };
}

/** Usuário para AvatarStack com tooltip. */
export const stackUser = (p: RosterPerson) => (p.user ? { ...p.user, title: p.title } : undefined);
