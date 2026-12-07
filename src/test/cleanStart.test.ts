import { describe, expect, it } from 'vitest';
import { withoutUserData } from './cleanStart';
import { CURRENT_USER_ID, createSeedState, defaultPrefs } from '@/lib/mock/seed';

const seed = createSeedState();
const clean = withoutUserData(seed, CURRENT_USER_ID);
const U = CURRENT_USER_ID;

describe('withoutUserData', () => {
  it('o seed de fato tem dados do usuário (o teste não é vazio)', () => {
    expect(seed.shifts.some((s) => s.assignedUserId === U)).toBe(true);
    expect(seed.members.some((m) => m.userId === U)).toBe(true);
  });

  it('nada do usuário sobra em nenhuma coleção', () => {
    expect(clean.members.filter((m) => m.userId === U)).toEqual([]);
    expect(clean.patterns.filter((p) => p.userId === U)).toEqual([]);
    expect(clean.shifts.filter((s) => s.originalUserId === U || s.assignedUserId === U)).toEqual([]);
    expect(clean.shifts.filter((s) => (s.history ?? []).some((h) => h.fromUserId === U || h.toUserId === U))).toEqual(
      [],
    );
    expect(clean.swaps.filter((w) => w.requesterId === U || w.targetId === U)).toEqual([]);
    expect(clean.absences.filter((a) => a.userId === U)).toEqual([]);
    expect(clean.leaves.filter((l) => l.userId === U)).toEqual([]);
    expect(clean.extraOffers.filter((o) => o.userId === U)).toEqual([]);
    expect(clean.patternRequests.filter((r) => r.userId === U)).toEqual([]);
    expect(clean.personalEvents.filter((e) => e.userId === U)).toEqual([]);
    expect(clean.notifications.filter((n) => n.userId === U)).toEqual([]);
    expect(clean.extras.flatMap((x) => x.invites).filter((i) => i.userId === U)).toEqual([]);
    expect(clean.prefs).toEqual(defaultPrefs);
  });

  it('mantém o usuário em users, os grupos e as outras pessoas', () => {
    expect(clean.users).toEqual(seed.users);
    expect(clean.users.some((u) => u.id === U)).toBe(true);
    expect(clean.groups).toEqual(seed.groups);
    expect(clean.members).toEqual(seed.members.filter((m) => m.userId !== U));
    expect(clean.members.length).toBeGreaterThan(0);
    expect(clean.shifts.length).toBeGreaterThan(0);
    expect(clean.extras).toHaveLength(seed.extras.length);
  });

  it('nenhuma troca, falta, folga ou referência aponta para plantão inexistente', () => {
    const ids = new Set(clean.shifts.map((s) => s.id));
    for (const w of clean.swaps) {
      expect(ids.has(w.requesterShiftId)).toBe(true);
      w.offeredShiftIds.forEach((id) => expect(ids.has(id)).toBe(true));
      if (w.acceptedShiftId) expect(ids.has(w.acceptedShiftId)).toBe(true);
    }
    clean.absences.forEach((a) => expect(ids.has(a.shiftId)).toBe(true));
    clean.leaves.forEach((l) => l.shiftIds.forEach((id) => expect(ids.has(id)).toBe(true)));
    const swapIds = new Set(clean.swaps.map((w) => w.id));
    clean.shifts.forEach((s) => s.swapRequestId && expect(swapIds.has(s.swapRequestId)).toBe(true));
    clean.swaps.forEach((w) => w.undoOfSwapId && expect(swapIds.has(w.undoOfSwapId)).toBe(true));
  });

  it('não altera o estado de entrada', () => {
    const before = JSON.stringify(seed);
    withoutUserData(seed, U);
    expect(JSON.stringify(seed)).toBe(before);
  });

  it('remove plantão de outra pessoa que passou pelo usuário e limpa a troca pendurada', () => {
    const base = createSeedState();
    const other = base.shifts.find((s) => s.assignedUserId !== U && s.originalUserId !== U)!;
    const withHist = {
      ...base,
      shifts: base.shifts.map((s) =>
        s.id === other.id
          ? {
              ...s,
              swapRequestId: 'swSumido',
              history: [{ type: 'swap' as const, fromUserId: U, toUserId: s.assignedUserId, at: s.startsAt }],
            }
          : s,
      ),
    };
    const out = withoutUserData(withHist, U);
    expect(out.shifts.some((s) => s.id === other.id)).toBe(false);
  });

  it('limpa swapRequestId que aponta para troca removida', () => {
    const base = createSeedState();
    const other = base.shifts.find((s) => s.assignedUserId !== U && s.originalUserId !== U && !s.history)!;
    const out = withoutUserData(
      { ...base, shifts: base.shifts.map((s) => (s.id === other.id ? { ...s, swapRequestId: 'nada' } : s)) },
      U,
    );
    expect(out.shifts.find((s) => s.id === other.id)?.swapRequestId).toBeUndefined();
  });
});
