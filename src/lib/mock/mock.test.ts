import { describe, expect, it } from 'vitest';
import { acceptSwap, respondExtra } from './actions';
import { staffingForDay, swapCandidates, monthlyStats, freeMembersFor } from './selectors';
import { createSeedState, MOCK_NOW } from './seed';

describe('seed + selectors', () => {
  const s = createSeedState();
  it('tem lotação ok, warn e critical na UTI em dezembro', () => {
    const levels = new Set<string>();
    for (let d = 1; d <= 31; d++) {
      const st = staffingForDay(s, 'g1', new Date(2026, 11, d));
      levels.add(st.day.level);
      levels.add(st.night.level);
    }
    expect(levels).toEqual(new Set(['ok', 'warn', 'critical']));
  });
  it('u1 tem trocas recebidas/cedidas em dezembro', () => {
    const st = monthlyStats(s, 'u1', undefined, new Date(2026, 11, 1), MOCK_NOW);
    expect(st.swapsGiven).toBe(1);
    expect(st.swapsReceived).toBe(1);
    expect(st.scheduled).toBeGreaterThan(10);
  });
  it('swapCandidates retorna plantões futuros do alvo', () => {
    const sw = s.swaps.find((x) => x.id === 'sw4')!;
    const c = swapCandidates(s, sw.requesterShiftId, 'u6');
    expect(c.length).toBeGreaterThan(0);
    expect(c.every((x) => x.assignedUserId === 'u6')).toBe(true);
  });
  it('freeMembersFor marca quem está de folga', () => {
    const r = freeMembersFor(s, 'g1', new Date(2026, 11, 4, 7), new Date(2026, 11, 4, 19));
    expect(r.find((m) => m.user.id === 'u1')?.available).toBe(true);
    expect(r.find((m) => m.user.id === 'u6')?.available).toBe(false);
  });
});

describe('actions', () => {
  it('acceptSwap troca assignedUserId e mantém originalUserId', () => {
    const s = createSeedState();
    const sw = s.swaps.find((x) => x.id === 'sw3')!;
    const n = acceptSwap(s, 'sw3', sw.offeredShiftIds[0]);
    const a = n.shifts.find((x) => x.id === sw.requesterShiftId)!;
    const b = n.shifts.find((x) => x.id === sw.offeredShiftIds[0])!;
    expect([a.assignedUserId, a.originalUserId, a.status]).toEqual(['u1', 'u5', 'swapped']);
    expect([b.assignedUserId, b.originalUserId, b.status]).toEqual(['u5', 'u1', 'swapped']);
    expect(n.swaps.find((x) => x.id === 'sw3')?.status).toBe('accepted');
    expect(n.notifications.length).toBe(s.notifications.length + 1);
  });
  it('respondExtra cria e remove Shift extra', () => {
    const s = createSeedState();
    const a = respondExtra(s, 'x1', 'u1', 'accepted');
    expect(a.shifts.some((x) => x.id === 'extra_x1_u1' && x.kind === 'extra')).toBe(true);
    // vagas esgotadas (slots=2, u3 e u1 já aceitaram)
    const full = respondExtra(a, 'x1', 'u4', 'accepted');
    expect(full.shifts.some((x) => x.id === 'extra_x1_u4')).toBe(false);
    const b = respondExtra(a, 'x1', 'u1', 'declined');
    expect(b.shifts.some((x) => x.id === 'extra_x1_u1')).toBe(false);
  });
});
