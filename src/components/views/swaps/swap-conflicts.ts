import { isAvailable } from '@/lib/schedule/availability';
import { dayLabel, firstName } from '@/lib/format';
import { groupById, shiftById, userById } from '@/lib/mock/selectors';
import { historyOf, swapKind } from '@/lib/schedule/transfers';
import type { MockState, PersonalEvent, Shift, SwapRequest } from '@/lib/types';

const REASON: Record<string, string> = {
  overlap: 'você já tem plantão nesse horário',
  absence: 'você tem falta/atestado nesse horário',
  rest: 'não respeita o descanso mínimo',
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

/**
 * Compromissos pessoais MEUS (quem aceita) que batem com o plantão que passo a cobrir: só aviso, não bloqueia.
 * O compromisso dela é invisível para mim e não entra aqui.
 */
export function swapPersonalConflicts(state: MockState, swap: SwapRequest, chosen: Shift | undefined): PersonalEvent[] {
  const rs = shiftById(state, swap.requesterShiftId);
  if (!rs) return [];
  const av = isAvailable({ userId: swap.targetId, startsAt: rs.startsAt, endsAt: rs.endsAt }, state, {
    ignoreShiftIds: chosen ? [chosen.id] : [],
    includePersonal: true,
  });
  return av.personalConflicts ?? [];
}

/**
 * Pedido de desfazer/devolver que EU recebo: compromissos pessoais meus que batem com os plantões que
 * voltam para mim (desfazer) ou com a data que escolho em troca (devolução). Só aviso.
 */
export function transferPersonalConflicts(state: MockState, swap: SwapRequest, choiceId?: string): PersonalEvent[] {
  const rs = shiftById(state, swap.requesterShiftId);
  if (!rs) return [];
  const incoming =
    swapKind(swap) === 'return'
      ? [choiceId ? shiftById(state, choiceId) : undefined]
      : [rs, ...swap.offeredShiftIds.map((id) => shiftById(state, id))].filter(
          (s) => s && (historyOf(s).at(-1)?.fromUserId ?? s.originalUserId) === swap.targetId,
        );
  const ids = incoming.flatMap((s) => s ?? []);
  const keep = new Set(ids.map((s) => s.id));
  const seen = new Map<string, PersonalEvent>();
  for (const s of ids) {
    const av = isAvailable({ userId: swap.targetId, startsAt: s.startsAt, endsAt: s.endsAt }, state, {
      ignoreShiftIds: [...keep],
      includePersonal: true,
    });
    for (const ev of av.personalConflicts ?? []) seen.set(ev.id, ev);
  }
  return [...seen.values()];
}
