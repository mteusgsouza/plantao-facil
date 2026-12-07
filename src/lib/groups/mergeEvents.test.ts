import { describe, expect, it } from 'vitest';
import { createSeedState } from '../mock/seed';
import { withoutUserData } from '@/test/cleanStart';
import { isAvailable } from '../schedule/availability';
import { personalConflictMessage } from '../schedule/personalNotice';
import { mergeRemote } from './merge';
import type { GroupRow, PatternRow, PersonalEventRow, RemoteSnapshot } from './rows';

const ME = '11111111-1111-1111-1111-111111111111';
const OTHER = '22222222-2222-2222-2222-222222222222';
const NOW = new Date(2026, 11, 1, 9, 0);

const group = (id: string): GroupRow => ({
  id,
  name: id,
  color: 'rose',
  kind: 'team',
  invite_code: id,
  timezone: 'America/Sao_Paulo',
  day_start: '07:00:00',
  night_start: '19:00:00',
  min_staff_day: 1,
  min_staff_night: 1,
  min_rest_hours: 0,
  min_change_notice_hours: 48,
});
const rule = (id: string, groupId: string, userId: string, startTime: string): PatternRow => ({
  id,
  group_id: groupId,
  user_id: userId,
  kind: 'cycle',
  parity: null,
  weekdays: null,
  start_time: startTime,
  anchor_start: `2026-12-02T${startTime}-03:00`,
  duty_hours: 6,
  cycle_hours: 48,
  label: '6x42',
  active: true,
  ended_at: null,
});
const event: PersonalEventRow = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  user_id: ME,
  title: 'Curso',
  starts_at: '2026-12-02T12:00:00-03:00',
  ends_at: '2026-12-02T18:00:00-03:00',
  all_day: false,
  note: null,
  source: 'manual',
};

const snap: RemoteSnapshot = {
  groups: [group('g1'), group('g2')],
  members: ['g1', 'g2'].flatMap((g) => [
    { group_id: g, user_id: ME, role: 'member' as const, on_duty: true },
    { group_id: g, user_id: OTHER, role: 'member' as const, on_duty: true },
  ]),
  joinRequests: [],
  patterns: [rule('p1', 'g1', ME, '07:00:00'), rule('p2', 'g2', ME, '15:00:00'), rule('p3', 'g1', OTHER, '07:00:00')],
  patternRequests: [],
  people: [],
  personalEvents: [event],
};

const clean = () => withoutUserData(createSeedState(), 'u1');
const at = (h: number) => new Date(2026, 11, 2, h);

describe('agenda pessoal mesclada com as escalas reais (V-01, V-04, P-04, P-05)', () => {
  const state = mergeRemote(clean(), snap, ME, NOW);

  it('o compromisso do banco vira do usuário logado e só dele', () => {
    expect(state.personalEvents.filter((e) => e.id === event.id)).toEqual([
      expect.objectContaining({ userId: 'u1', title: 'Curso' }),
    ]);
  });

  it('sobreposição real entre plantões de grupos diferentes bloqueia; emendado só avisa', () => {
    const slot = (a: number, b: number) => ({ userId: 'u1', startsAt: at(a), endsAt: at(b) });
    expect(isAvailable(slot(10, 14), state)).toMatchObject({ ok: false, reason: 'overlap' });
    expect(isAvailable(slot(14, 16), state)).toMatchObject({ ok: false, reason: 'overlap' });
    expect(isAvailable(slot(13, 15), state)).toMatchObject({ ok: true, warnings: ['double'] });
  });

  it('compromisso só avisa o próprio usuário e nunca bloqueia', () => {
    const slot = { userId: 'u1', startsAt: at(12), endsAt: at(18) };
    const withEvents = { ...state, shifts: state.shifts.filter((s) => s.assignedUserId !== 'u1') };
    const r = isAvailable(slot, withEvents, { includePersonal: true });
    expect(r).toMatchObject({ ok: true, warnings: ['personal'] });
    expect(personalConflictMessage(r.personalConflicts)).toContain('Curso');
    expect(isAvailable(slot, withEvents)).toEqual({ ok: true });
  });

  it('o compromisso não deixa ninguém indisponível para colegas', () => {
    const slot = { userId: OTHER, startsAt: at(12), endsAt: at(18) };
    const noShifts = { ...state, shifts: [] };
    expect(isAvailable(slot, noShifts, { includePersonal: true })).toEqual({ ok: true });
  });

  it('refazer a mesclagem com o mesmo snapshot dá o mesmo resultado', () => {
    expect(mergeRemote(state, snap, ME, NOW).personalEvents).toEqual(state.personalEvents);
  });
});
