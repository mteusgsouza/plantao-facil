import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../mock/emptyState';
import { effectiveActiveGroupId } from '../mock/persist';
import { personalGroupsForUser, shiftsForUser, teamGroupsForUser } from '../mock/selectors';
import { effectiveViewAs } from '../viewAs';
import { mergeRemote } from './merge';
import { remoteExtraShiftId } from './mergeExtras';
import type { ExtraShiftRow, GroupRow, RemoteSnapshot } from './rows';

const ME = '11111111-1111-1111-1111-111111111111';
const OTHER = '22222222-2222-2222-2222-222222222222';
const GP = 'gp-personal-1';
const GT = 'gt-team-1';
const EX_P = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
const EX_T = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
const NOW = new Date(2026, 11, 1, 9, 0);

const groupRow = (id: string, kind: 'team' | 'personal', name: string): GroupRow => ({
  id,
  name,
  color: 'violet',
  kind,
  invite_code: kind === 'team' ? 'GT-1234' : null,
  timezone: 'America/Sao_Paulo',
  day_start: '07:00:00',
  night_start: '19:00:00',
  min_staff_day: 1,
  min_staff_night: 1,
  min_rest_hours: 0,
  min_change_notice_hours: 48,
});
const extraRow = (id: string, groupId: string): ExtraShiftRow => ({
  id,
  group_id: groupId,
  date: '2026-12-10',
  period: 'day',
  starts_at: '2026-12-10T10:00:00+00:00',
  ends_at: '2026-12-10T22:00:00+00:00',
  slots: 1,
  note: null,
  status: 'open',
  created_by: ME,
  created_at: '2026-12-02T12:00:00+00:00',
  extra_assignments: [{ user_id: ME, status: 'accepted', responded_at: '2026-12-03T12:00:00+00:00' }],
});
const personalPattern = {
  id: 'pat-p',
  group_id: GP,
  user_id: ME,
  kind: 'cycle' as const,
  parity: null,
  weekdays: null,
  start_time: '07:00:00',
  anchor_start: '2026-12-01T10:00:00Z',
  duty_hours: 12,
  cycle_hours: 48,
  label: '12x36',
  active: true,
  ended_at: null,
};

const snap = (over: Partial<RemoteSnapshot> = {}): RemoteSnapshot => ({
  groups: [groupRow(GT, 'team', 'UTI'), groupRow(GP, 'personal', 'Hospital X')],
  members: [
    { group_id: GT, user_id: ME, role: 'member', on_duty: true },
    { group_id: GT, user_id: OTHER, role: 'manager', on_duty: true },
    { group_id: GP, user_id: ME, role: 'manager', on_duty: true },
  ],
  joinRequests: [],
  patterns: [],
  patternRequests: [],
  people: [],
  ...over,
});

describe('mergeRemote com escala pessoal', () => {
  it('marca o grupo pessoal e filtra os extras dele da lista de extras', () => {
    const s = mergeRemote(createEmptyState(), snap({ extras: [extraRow(EX_P, GP), extraRow(EX_T, GT)] }), ME, NOW);
    expect(s.groups.find((g) => g.id === GP)?.personal).toBe(true);
    expect(s.groups.find((g) => g.id === GT)?.personal).toBeUndefined();
    expect(s.extras.map((x) => x.id)).toEqual([EX_T]);
    expect(personalGroupsForUser(s, 'u1').map((g) => g.id)).toEqual([GP]);
    expect(teamGroupsForUser(s, 'u1').map((g) => g.id)).toEqual([GT]);
  });

  it('plantão recebido (extra do grupo pessoal com troca) vira swapped vindo do contato', () => {
    const received = remoteExtraShiftId(EX_P, ME);
    const s = mergeRemote(
      createEmptyState(),
      snap({
        extras: [extraRow(EX_P, GP)],
        personalContacts: [{ id: 'c1', name: 'Beto', color: 'rose', icon: 'user' }],
        personalSwaps: [
          {
            id: 'ps1',
            group_id: GP,
            shift_id: 'sh_x',
            contact_id: 'c1',
            received_extra_id: EX_P,
            note: null,
            created_at: '2026-12-03T12:00:00Z',
          },
        ],
      }),
      ME,
      NOW,
    );
    const sh = s.shifts.find((x) => x.id === received);
    expect(sh).toMatchObject({
      kind: 'regular',
      status: 'swapped',
      originalUserId: 'contact:c1',
      assignedUserId: 'u1',
    });
    expect(s.extras).toEqual([]);
    expect(s.contacts).toEqual([{ id: 'c1', name: 'Beto', color: 'rose', icon: 'user' }]);
    expect(s.personalSwaps).toHaveLength(1);
  });

  it('sem personalSwaps/contatos no snapshot, mantém os do estado', () => {
    const base = {
      ...createEmptyState(),
      contacts: [{ id: 'k', name: 'K', color: 'sky' as const, icon: 'user' as const }],
    };
    const s = mergeRemote(base, snap(), ME, NOW);
    expect(s.contacts).toEqual(base.contacts);
    expect(s.personalSwaps).toEqual([]);
  });

  it('aceite F2: só escala pessoal, sem grupo de equipe: visão de membro, nenhum grupo ativo e plantões aparecem', () => {
    const s = mergeRemote(
      createEmptyState(),
      snap({
        groups: [groupRow(GP, 'personal', 'Hospital X')],
        members: [{ group_id: GP, user_id: ME, role: 'manager', on_duty: true }],
        patterns: [personalPattern],
      }),
      ME,
      NOW,
    );
    const active = effectiveActiveGroupId(s, 'u1', GP);
    expect(active).toBe('');
    const role = s.members.find((m) => m.groupId === active && m.userId === 'u1')?.role;
    expect(effectiveViewAs(role === 'manager')).toBe('member');
    const mine = shiftsForUser(s, 'u1', { from: new Date(2026, 11, 1), to: new Date(2026, 11, 10) });
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((x) => x.groupId === GP)).toBe(true);
  });
});
