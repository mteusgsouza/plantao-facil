import { describe, expect, it } from 'vitest';
import {
  freeMembersFor,
  groupById,
  groupsForUser,
  membersOfGroup,
  monthlyStats,
  pendingSwapsForUser,
  personalEventsForUser,
  roleIn,
  shiftById,
  shiftsForGroupDay,
  shiftsForUser,
  staffingLevel,
  swapById,
  unreadNotifications,
  userById,
} from './selectors';
import type { Shift } from '../types';
import { createSeedState, MOCK_NOW } from './seed';

const s = createSeedState();
const dec = { from: new Date(2026, 11, 1), to: new Date(2027, 0, 1) };

describe('selectors: lookups', () => {
  it('byId', () => {
    expect(userById(s, 'u1')?.name).toBe('Mateus Lima');
    expect(userById(s, 'nada')).toBeUndefined();
    expect(groupById(s, 'g1')?.name).toBe('UTI Adulto');
    expect(shiftById(s, s.shifts[0]!.id)).toBe(s.shifts[0]);
    expect(swapById(s, 'sw1')?.id).toBe('sw1');
  });
  it('grupos, membros e papéis', () => {
    expect(groupsForUser(s, 'u1').length).toBeGreaterThan(0);
    const ms = membersOfGroup(s, 'g1');
    expect(ms.length).toBeGreaterThan(0);
    expect(ms.every((m) => m.user.id === m.userId)).toBe(true);
    expect(membersOfGroup({ ...s, users: [] }, 'g1')).toEqual([]);
    const m = s.members.find((x) => x.groupId === 'g1')!;
    expect(roleIn(s, 'g1', m.userId)).toBe(m.role);
    expect(roleIn(s, 'g1', 'nada')).toBeUndefined();
  });
});

describe('selectors: shifts', () => {
  it('shiftsForUser filtra por usuário, período e grupo, ordenado', () => {
    const all = shiftsForUser(s, 'u1', dec);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((x) => x.assignedUserId === 'u1')).toBe(true);
    expect(all.map((x) => x.startsAt)).toEqual([...all.map((x) => x.startsAt)].sort());
    const g2 = shiftsForUser(s, 'u1', { ...dec, groupId: 'g2' });
    expect(g2.every((x) => x.groupId === 'g2')).toBe(true);
  });
  it('shiftsForGroupDay traz só plantões que começam no dia', () => {
    const day = shiftsForGroupDay(s, 'g1', new Date(2026, 11, 4));
    expect(day.length).toBeGreaterThan(0);
    expect(day.every((x) => new Date(x.startsAt).getDate() === 4)).toBe(true);
  });
  it('staffingLevel', () => {
    expect(staffingLevel(3, 3)).toBe('ok');
    expect(staffingLevel(2, 3)).toBe('warn');
    expect(staffingLevel(1, 3)).toBe('critical');
  });
});

describe('selectors: monthlyStats', () => {
  it('filtra por grupo e usa MOCK_NOW por padrão', () => {
    const month = new Date(2026, 11, 1);
    const all = monthlyStats(s, { userId: 'u1', month });
    const withNow = monthlyStats(s, { userId: 'u1', month, now: MOCK_NOW });
    expect(all).toEqual(withNow);
    const g1 = monthlyStats(s, { userId: 'u1', groupId: 'g1', month });
    expect(g1.scheduled).toBeLessThanOrEqual(all.scheduled);
    const later = monthlyStats(s, { userId: 'u1', month, now: new Date(2027, 0, 1) });
    expect(later.done).toBe(later.scheduled);
    expect(later.doneHours).toBe(later.hours);
  });
  it('conta faltas, atestados e extras', () => {
    const ids = s.shifts.filter((x) => x.assignedUserId === 'u1').slice(0, 3);
    const mod = {
      ...s,
      shifts: s.shifts.map((x) => {
        if (x.id === ids[0]!.id) return { ...x, status: 'absent' as const };
        if (x.id === ids[1]!.id) return { ...x, status: 'medical_leave' as const };
        if (x.id === ids[2]!.id) return { ...x, kind: 'extra' as const };
        return x;
      }),
    };
    const month = new Date(ids[0]!.startsAt);
    const a = monthlyStats(mod, { userId: 'u1', month });
    const b = monthlyStats(s, { userId: 'u1', month });
    expect(a.absences).toBeGreaterThanOrEqual(b.absences + 1);
    expect(a.medicalCertificates).toBeGreaterThanOrEqual(b.medicalCertificates + 1);
    expect(a.extras).toBeGreaterThanOrEqual(b.extras);
  });
});

describe('selectors: pessoais e notificações', () => {
  it('personalEventsForUser', () => {
    const ev = s.personalEvents.find((e) => e.userId === 'u1')!;
    const found = personalEventsForUser(s, 'u1', new Date(ev.startsAt), new Date(new Date(ev.endsAt).getTime() + 1));
    expect(found.map((e) => e.id)).toContain(ev.id);
    expect(personalEventsForUser(s, 'u1', new Date(2000, 0, 1), new Date(2000, 0, 2))).toEqual([]);
  });
  it('pendingSwapsForUser e unreadNotifications', () => {
    const pending = s.swaps.filter((x) => x.status === 'pending');
    for (const sw of pending) expect(pendingSwapsForUser(s, sw.targetId).map((x) => x.id)).toContain(sw.id);
    expect(pendingSwapsForUser(s, 'nada')).toEqual([]);
    const un = unreadNotifications(s, 'u1');
    expect(un.every((n) => n.userId === 'u1' && !n.read && new Date(n.sendAt) <= MOCK_NOW)).toBe(true);
    expect(unreadNotifications(s, 'u1', new Date(2000, 0, 1))).toEqual([]);
  });
});

describe('freeMembersFor: emenda e privacidade entre hospitais', () => {
  const shift = (id: string, userId: string, groupId: string, startsAt: Date, endsAt: Date): Shift => ({
    id,
    groupId,
    originalUserId: userId,
    assignedUserId: userId,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    period: startsAt.getHours() < 12 ? 'day' : 'night',
    kind: 'regular',
    status: 'scheduled',
  });
  const noon = (d: number, h: number) => new Date(2030, 0, d, h);
  const base = { ...s, shifts: [] as Shift[], personalEvents: [], absences: [] };
  const night = [noon(10, 19), noon(11, 7)] as const;

  it('vizinho de OUTRO grupo: só sameGroup=false, sem turno do plantão vizinho', () => {
    const state = { ...base, shifts: [shift('x', 'u10', 'g1', noon(10, 7), noon(10, 19))] };
    const r = freeMembersFor(state, 'g2', ...night).find((m) => m.user.id === 'u10')!;
    expect(r.available).toBe(true);
    expect(r.double).toEqual({ sameGroup: false });
    expect(JSON.stringify(r)).not.toMatch(/g1|UTI|day|diurno|adjacentPeriod/);
  });
  it('vizinho do MESMO grupo: informa o turno vizinho', () => {
    const state = { ...base, shifts: [shift('x', 'u10', 'g2', noon(10, 7), noon(10, 19))] };
    const r = freeMembersFor(state, 'g2', ...night).find((m) => m.user.id === 'u10')!;
    expect(r.double).toEqual({ sameGroup: true, adjacentPeriod: 'day' });
  });
  it('vizinhos de grupos diferentes (antes e depois): não vaza nada', () => {
    const state = {
      ...base,
      shifts: [shift('x', 'u10', 'g2', noon(10, 7), noon(10, 19)), shift('y', 'u10', 'g1', noon(11, 7), noon(11, 19))],
    };
    const r = freeMembersFor(state, 'g2', ...night).find((m) => m.user.id === 'u10')!;
    expect(r.double).toEqual({ sameGroup: false });
  });
  it('sem vizinho não há emenda', () => {
    const r = freeMembersFor(base, 'g2', ...night).find((m) => m.user.id === 'u10')!;
    expect(r.double).toBeUndefined();
  });
});
