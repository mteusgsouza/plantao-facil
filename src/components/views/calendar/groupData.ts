import { firstName } from '@/lib/format';
import { shiftsForGroupDay, staffingForDay, userById, type StaffingSlot } from '@/lib/mock/selectors';
import { canSeeChain, chainPath, transferChain } from '@/lib/schedule/transfers';
import type { MockState, Period, Shift, User } from '@/lib/types';

export interface RosterPerson {
  shift: Shift;
  user: User | undefined;
  /** falta / atestado */
  absent: boolean;
  mine: boolean;
  /** Emendado neste turno (só na visão do gerente; sem dizer onde é o outro plantão). */
  inDouble: boolean;
  /** "no lugar de X" (troca) */
  replaced?: string;
  /** Passagens de mão do plantão (trocas, devoluções...). */
  hops: number;
  /** Cadeia completa ("Mateus → Fernanda → Diego"): só para quem pode vê-la (gerente do grupo, quem participou). */
  chain?: string;
  /** Tooltip pronto: nome + situação. */
  title: string;
}

export interface RosterSlot {
  people: RosterPerson[];
  staffing: StaffingSlot;
}

export interface RosterContext {
  currentUserId: string;
  /** Plantões emendados a marcar (`useDoubleShiftIds`); vazio/ausente para membros comuns. */
  doubleIds?: ReadonlySet<string>;
}

/** "No lugar de", nº de trocas, cadeia (se o espectador pode vê-la) e tooltip de um plantão da escala do grupo. */
function transferInfo(
  state: MockState,
  shift: Shift,
  ctx: { user: User | undefined; absent: boolean; viewerId: string },
) {
  const { user, absent, viewerId } = ctx;
  const orig = shift.originalUserId !== shift.assignedUserId ? userById(state, shift.originalUserId) : undefined;
  const replaced = orig && shift.kind === 'regular' ? firstName(orig.name) : undefined;
  const { jumps: hops } = transferChain(shift);
  const names = chainPath(shift).map((id) => firstName(userById(state, id)?.name ?? '?'));
  const chain = hops > 1 && canSeeChain(state, shift, viewerId) ? names.join(' → ') : undefined;
  const bits = [
    absent ? (shift.status === 'absent' ? 'falta' : 'atestado') : null,
    shift.kind === 'extra' ? 'extra' : null,
    replaced ? `no lugar de ${replaced}` : null,
    hops > 1 ? `${hops} trocas` : null,
    chain ? `cadeia: ${chain}` : null,
  ].filter(Boolean);
  return { replaced, hops, chain, title: `${user?.name ?? '?'}${bits.length ? ` · ${bits.join(' · ')}` : ''}` };
}

/** Escalados de um dia do grupo, separados por período (ausentes por último). Helper local da visão do grupo. */
export function rosterForDay(
  state: MockState,
  groupId: string,
  date: Date,
  { currentUserId, doubleIds }: RosterContext,
): Record<Period, RosterSlot> {
  const shifts = shiftsForGroupDay(state, groupId, date).filter((s) => s.status !== 'cancelled');
  const staffing = staffingForDay(state, groupId, date);
  const build = (period: Period): RosterSlot => {
    const people = shifts
      .filter((s) => s.period === period)
      .map<RosterPerson>((shift) => {
        const user = userById(state, shift.assignedUserId);
        const absent = shift.status === 'absent' || shift.status === 'medical_leave';
        const { replaced, hops, chain, title } = transferInfo(state, shift, { user, absent, viewerId: currentUserId });
        return {
          shift,
          user,
          absent,
          mine: shift.assignedUserId === currentUserId,
          inDouble: !!doubleIds?.has(shift.id),
          replaced,
          hops,
          chain,
          title,
        };
      })
      .sort((a, b) => Number(a.absent) - Number(b.absent));
    return { people, staffing: staffing[period] };
  };
  return { day: build('day'), night: build('night') };
}

/** Usuário para AvatarStack com tooltip. */
export const stackUser = (p: RosterPerson) => (p.user ? { ...p.user, title: p.title } : undefined);
