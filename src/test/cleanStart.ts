import type { MockState, Shift } from '@/lib/types';
import { defaultPrefs } from '@/lib/mock/emptyState';

const touchesUser = (s: Shift, userId: string) =>
  s.originalUserId === userId ||
  s.assignedUserId === userId ||
  (s.history ?? []).some((h) => h.fromUserId === userId || h.toUserId === userId);

/**
 * Estado sem NADA do usuário: sai de grupos, escalas, plantões, pedidos, compromissos e notificações,
 * e as preferências voltam ao padrão. O usuário continua em `users`; grupos, pessoas e plantões dos
 * outros ficam (para ele entrar num grupo pelo convite ou criar o seu). Nada fica apontando para um
 * plantão ou troca removidos.
 */
export function withoutUserData(state: MockState, userId: string): MockState {
  const shifts = state.shifts.filter((s) => !touchesUser(s, userId));
  const shiftIds = new Set(shifts.map((s) => s.id));
  const known = (id: string) => shiftIds.has(id);

  const swaps = state.swaps.filter(
    (w) =>
      w.requesterId !== userId &&
      w.targetId !== userId &&
      known(w.requesterShiftId) &&
      w.offeredShiftIds.every(known) &&
      (!w.acceptedShiftId || known(w.acceptedShiftId)),
  );
  // Pedido de desfazer cuja troca original sumiu também some (só pode acontecer em cadeia).
  const swapIds = new Set(swaps.map((w) => w.id));
  const keptSwaps = swaps.filter((w) => !w.undoOfSwapId || swapIds.has(w.undoOfSwapId));
  const keptSwapIds = new Set(keptSwaps.map((w) => w.id));

  return {
    ...state,
    members: state.members.filter((m) => m.userId !== userId),
    patterns: state.patterns.filter((p) => p.userId !== userId),
    shifts: shifts.map((s) =>
      s.swapRequestId && !keptSwapIds.has(s.swapRequestId) ? { ...s, swapRequestId: undefined } : s,
    ),
    swaps: keptSwaps,
    absences: state.absences.filter((a) => a.userId !== userId && known(a.shiftId)),
    leaves: state.leaves.filter((l) => l.userId !== userId && l.shiftIds.every(known)),
    extraOffers: state.extraOffers.filter((o) => o.userId !== userId),
    patternRequests: state.patternRequests.filter((r) => r.userId !== userId),
    extras: state.extras.map((x) => ({ ...x, invites: x.invites.filter((i) => i.userId !== userId) })),
    personalEvents: state.personalEvents.filter((e) => e.userId !== userId),
    notifications: state.notifications.filter((n) => n.userId !== userId),
    prefs: structuredClone(defaultPrefs),
  };
}
