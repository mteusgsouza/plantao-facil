import { describe, expect, it } from 'vitest';
import { acceptSwap, createPattern, respondExtra } from './actions';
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
    const st = monthlyStats(s, { userId: 'u1', month: new Date(2026, 11, 1), now: MOCK_NOW });
    expect(st.swapsGiven).toBe(3); // sw2, sw6 (cadeia) e sw8
    expect(st.swapsReceived).toBe(2); // sw2 e sw6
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

describe('seed: sem sobreposição', () => {
  it('nenhum usuário tem plantões sobrepostos (em qualquer grupo)', () => {
    const s = createSeedState();
    const bad: string[] = [];
    for (const u of s.users) {
      const mine = s.shifts
        .filter((x) => x.assignedUserId === u.id && (x.status === 'scheduled' || x.status === 'swapped'))
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
      for (let i = 0; i < mine.length; i++) {
        for (let j = i + 1; j < mine.length; j++) {
          if (mine[j]!.startsAt >= mine[i]!.endsAt) break;
          bad.push(`${u.id}: ${mine[i]!.id} x ${mine[j]!.id}`);
        }
      }
    }
    expect(bad).toEqual([]);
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
  it('acceptSwap recusa se gerar sobreposição', () => {
    const s = createSeedState();
    const sw = s.swaps.find((x) => x.id === 'sw3')!;
    const rs = s.shifts.find((x) => x.id === sw.requesterShiftId)!;
    // u1 passa a ter um plantão no PS no mesmo horário do plantão que cobriria
    const bad = {
      ...s,
      shifts: [...s.shifts, { ...rs, id: 'clash', groupId: 'g2', assignedUserId: 'u1', originalUserId: 'u1' }],
    };
    expect(acceptSwap(bad, 'sw3', sw.offeredShiftIds[0])).toBe(bad);
  });
  it('respondExtra recusa se o usuário já tem plantão no horário', () => {
    const s = createSeedState();
    const ex = s.extras.find((x) => x.id === 'x1')!;
    const bad = {
      ...s,
      shifts: [
        ...s.shifts,
        {
          id: 'clash',
          groupId: 'g2',
          originalUserId: 'u1',
          assignedUserId: 'u1',
          startsAt: ex.startsAt,
          endsAt: ex.endsAt,
          period: 'day' as const,
          kind: 'regular' as const,
          status: 'scheduled' as const,
        },
      ],
    };
    expect(respondExtra(bad, 'x1', 'u1', 'accepted')).toBe(bad);
  });
  it('createPattern não gera plantão sobreposto a plantões existentes', () => {
    const s = createSeedState();
    // PS diurno todo dia: os dias em que u1 já está na UTI (07–19) ficam de fora
    const n = createPattern(s, 'pz', {
      groupId: 'g2',
      kind: 'parity',
      parity: 'odd',
      startTime: '07:00',
      dutyHours: 12,
      label: 'Dias ímpares',
    });
    const mine = n.shifts
      .filter((x) => x.assignedUserId === 'u1' && (x.status === 'scheduled' || x.status === 'swapped'))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    for (let i = 1; i < mine.length; i++) expect(mine[i]!.startsAt >= mine[i - 1]!.endsAt).toBe(true);
  });
});
