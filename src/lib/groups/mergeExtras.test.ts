import { describe, expect, it } from 'vitest';
import { createSeedState } from '../mock/seed';
import type { ExtraRequest, MockState } from '../types';
import { mergeRemote } from './merge';
import {
  extraIdOfShiftId,
  isRemoteExtraShiftId,
  mergeExtras,
  remoteExtraShiftId,
  toExtraOffer,
  toExtraRequest,
  toExtraShifts,
} from './mergeExtras';
import type { ExtraOfferRow, ExtraShiftRow, RemoteSnapshot } from './rows';

const ME = '11111111-1111-1111-1111-111111111111';
const OTHER = '22222222-2222-2222-2222-222222222222';
const THIRD = '33333333-3333-3333-3333-333333333333';
const G = 'g-remote-1';
const EX = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
const NOW = new Date(2026, 11, 1, 9, 0);

const row = (over: Partial<ExtraShiftRow> = {}): ExtraShiftRow => ({
  id: EX,
  group_id: G,
  date: '2026-12-10',
  period: 'day',
  starts_at: '2026-12-10T10:00:00+00:00',
  ends_at: '2026-12-10T22:00:00+00:00',
  slots: 2,
  note: 'Cobertura',
  status: 'open',
  created_by: OTHER,
  created_at: '2026-12-02T12:00:00+00:00',
  extra_assignments: [
    { user_id: ME, status: 'accepted', responded_at: '2026-12-03T12:00:00+00:00' },
    { user_id: THIRD, status: 'pending', responded_at: null },
  ],
  ...over,
});

const offerRow = (over: Partial<ExtraOfferRow> = {}): ExtraOfferRow => ({
  id: 'off-1',
  group_id: G,
  user_id: ME,
  slots: [{ date: '2026-12-10', period: 'day' }],
  note: null,
  status: 'pending',
  approved_slots: null,
  manager_note: null,
  created_at: '2026-12-02T12:00:00+00:00',
  decided_at: null,
  decided_by: null,
  ...over,
});

const snap = (over: Partial<RemoteSnapshot> = {}): RemoteSnapshot => ({
  groups: [
    {
      id: G,
      name: 'UTI',
      color: 'teal',
      kind: 'team',
      invite_code: 'UTI-1234',
      timezone: 'America/Sao_Paulo',
      day_start: '07:00:00',
      night_start: '19:00:00',
      min_staff_day: 1,
      min_staff_night: 1,
      min_rest_hours: 0,
      min_change_notice_hours: 48,
    },
  ],
  members: [
    { group_id: G, user_id: ME, role: 'member', on_duty: true },
    { group_id: G, user_id: OTHER, role: 'manager', on_duty: true },
  ],
  joinRequests: [],
  patterns: [],
  patternRequests: [],
  people: [],
  ...over,
});

describe('ids de plantão extra de grupo real', () => {
  it('reconhece só rx_<extra>_<pessoa>', () => {
    expect(isRemoteExtraShiftId(remoteExtraShiftId(EX, ME))).toBe(true);
    expect(extraIdOfShiftId(remoteExtraShiftId(EX, ME))).toBe(EX);
    expect(extraIdOfShiftId('sh_x')).toBeNull();
    expect(isRemoteExtraShiftId('extra_x1_u1')).toBe(false);
    expect(isRemoteExtraShiftId(`sh_${EX}_2026120107`)).toBe(false);
  });
});

describe('conversões', () => {
  it('extra: convites visíveis com ids locais e nota opcional', () => {
    const ex = toExtraRequest(row(), ME);
    expect(ex).toMatchObject({ id: EX, groupId: G, createdBy: OTHER, slots: 2, note: 'Cobertura', period: 'day' });
    expect(ex.invites).toEqual([
      { userId: 'u1', status: 'accepted' },
      { userId: THIRD, status: 'pending' },
    ]);
    expect(toExtraRequest(row({ note: null, created_by: null, extra_assignments: null }), ME)).toMatchObject({
      createdBy: '',
      invites: [],
    });
    expect(toExtraRequest(row({ note: null }), ME)).not.toHaveProperty('note');
  });

  it('só quem aceitou ganha plantão extra, com cadeia do tipo extra', () => {
    const shifts = toExtraShifts(row(), ME);
    expect(shifts).toHaveLength(1);
    expect(shifts[0]).toMatchObject({
      id: remoteExtraShiftId(EX, ME),
      assignedUserId: 'u1',
      originalUserId: 'u1',
      kind: 'extra',
      status: 'scheduled',
      period: 'day',
      history: [{ type: 'extra', fromUserId: OTHER, toUserId: 'u1', at: '2026-12-03T12:00:00+00:00' }],
    });
    expect(toExtraShifts(row({ extra_assignments: null }), ME)).toEqual([]);
  });

  it('oferta: aprovados, decisão e nota do gerente', () => {
    expect(toExtraOffer(offerRow(), ME)).toMatchObject({ userId: 'u1', status: 'pending' });
    const decided = toExtraOffer(
      offerRow({
        status: 'partially_approved',
        approved_slots: [{ date: '2026-12-10', period: 'day' }],
        note: 'ok',
        decided_at: '2026-12-03T00:00:00+00:00',
        decided_by: OTHER,
        manager_note: 'Só esse',
      }),
      ME,
    );
    expect(decided).toMatchObject({
      approvedSlots: [{ date: '2026-12-10', period: 'day' }],
      decidedBy: OTHER,
      managerNote: 'Só esse',
      note: 'ok',
    });
  });
});

describe('mergeExtras / mergeRemote', () => {
  const localExtra = (groupId: string): ExtraRequest => ({
    id: `x-${groupId}`,
    groupId,
    createdBy: 'u1',
    startsAt: '2026-12-10T10:00:00.000Z',
    endsAt: '2026-12-10T22:00:00.000Z',
    period: 'day',
    slots: 1,
    invites: [],
    createdAt: '2026-12-01T00:00:00.000Z',
  });

  it('troca os extras e as ofertas de grupo real pelos do banco e mantém os do exemplo', () => {
    const base: MockState = {
      ...createSeedState(),
      extras: [localExtra(G), localExtra('g1')],
      extraOffers: [{ ...toExtraOffer(offerRow(), ME), id: 'old', userId: 'u1' }],
    };
    const r = mergeExtras(base, snap({ extras: [row()], extraOffers: [offerRow()] }), ME, (g) => g === G);
    expect(r.extras.map((x) => x.id)).toEqual(['x-g1', EX]);
    expect(r.extraOffers.map((o) => o.id)).toEqual(['off-1']);
    expect(r.extraShifts.map((x) => x.id)).toEqual([remoteExtraShiftId(EX, ME)]);
  });

  it('mergeRemote põe o extra aceito entre os plantões, é idempotente e descarta o extra local do grupo real', () => {
    const seed = createSeedState();
    const s0: MockState = { ...seed, extras: [...seed.extras, localExtra(G)] };
    const a = mergeRemote(s0, snap({ extras: [row()] }), ME, NOW);
    expect(a.extras.map((x) => x.id)).toEqual([...seed.extras.map((x) => x.id), EX]);
    expect(a.shifts.filter((x) => x.kind === 'extra' && x.groupId === G).map((x) => x.id)).toEqual([
      remoteExtraShiftId(EX, ME),
    ]);
    expect(mergeRemote(a, snap({ extras: [row()] }), ME, NOW)).toEqual(a);
    // extra cancelado (o banco não o entrega mais) some, junto com o plantão
    const b = mergeRemote(a, snap({ extras: [] }), ME, NOW);
    expect(b.extras.some((x) => x.id === EX)).toBe(false);
    expect(b.shifts.some((x) => x.id === remoteExtraShiftId(EX, ME))).toBe(false);
  });
});
