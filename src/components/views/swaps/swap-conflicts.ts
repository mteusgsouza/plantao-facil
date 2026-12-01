import { isAvailable } from '@/lib/schedule/availability';
import { firstName } from '@/lib/format';
import { groupById, shiftById, userById } from '@/lib/mock/selectors';
import type { MockState, Shift, SwapRequest } from '@/lib/types';
import { dayLabel } from './swap-utils';

const REASON: Record<string, string> = {
  overlap: 'você já tem plantão nesse horário',
  absence: 'você tem falta/atestado nesse horário',
  rest: 'não respeita o descanso mínimo',
  personal: 'conflita com um compromisso seu',
};

/** Conflitos de disponibilidade ao aceitar: eu cubro o plantão dela; ela cobre o escolhido. */
export function swapConflicts(state: MockState, swap: SwapRequest, chosen: Shift | undefined): string[] {
  const rs = shiftById(state, swap.requesterShiftId);
  if (!rs) return [];
  const rest = groupById(state, rs.groupId)?.minRestHours ?? 11;
  const out: string[] = [];
  const mine = isAvailable({ userId: swap.targetId, startsAt: rs.startsAt, endsAt: rs.endsAt }, state, {
    minRestHours: rest,
    ignoreShiftIds: chosen ? [chosen.id] : [],
  });
  if (!mine.ok) out.push(`Para você: ${REASON[mine.reason ?? ''] ?? 'indisponível'}.`);
  if (chosen) {
    const hers = isAvailable({ userId: swap.requesterId, startsAt: chosen.startsAt, endsAt: chosen.endsAt }, state, {
      minRestHours: rest,
      ignoreShiftIds: [rs.id],
    });
    if (!hers.ok)
      out.push(
        `${firstName(userById(state, swap.requesterId)?.name ?? 'A pessoa')} não está mais disponível em ${dayLabel(chosen.startsAt)}.`,
      );
  }
  return out;
}
