import { describe, expect, it } from 'vitest';
import { createSeedState } from '../mock/seed';
import type { Shift, SwapRequest } from '../types';
import { mergeRemote } from './merge';
import { isRemoteShiftId, markPendingSwaps, toOverrideShift, toSwapRequest } from './mergeTransfers';
import type {
  LeaveRequestRow,
  PatternRow,
  RemoteSnapshot,
  ShiftAbsenceRow,
  ShiftOverrideRow,
  SwapRequestRow,
} from './rows';

const ME = '11111111-1111-1111-1111-111111111111';
const OTHER = '22222222-2222-2222-2222-222222222222';
const THIRD = '33333333-3333-3333-3333-333333333333';
const G = 'g-remote-1';
const PID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const NOW = new Date(2026, 11, 1, 9, 0);
// 12x36 de OTHER a partir de 01/12 07h (SP): o primeiro plantão é sh_<PID>_2026120107.
const FIRST = `sh_${PID}_2026120107`;
const SECOND = `sh_${PID}_2026120307`;

const rule = (over: Partial<PatternRow> = {}): PatternRow => ({
  id: PID,
  group_id: G,
  user_id: OTHER,
  kind: 'cycle',
  parity: null,
  weekdays: null,
  start_time: '07:00:00',
  anchor_start: '2026-12-01T10:00:00Z',
  duty_hours: 12,
  cycle_hours: 48,
  label: '12x36',
  active: true,
  ended_at: null,
  ...over,
});

const override = (over: Partial<ShiftOverrideRow> = {}): ShiftOverrideRow => ({
  id: FIRST,
  group_id: G,
  pattern_id: PID,
  assigned_user_id: ME,
  starts_at: '2026-12-01T10:00:00+00:00',
  ends_at: '2026-12-01T22:00:00+00:00',
  period: 'day',
  kind: 'regular',
  status: 'swapped',
  shift_transfers: [
    { seq: 2, type: 'cover', from_user_id: THIRD, to_user_id: ME, at: '2026-11-25T12:00:00Z', request_id: 'r2' },
    { seq: 1, type: 'swap', from_user_id: OTHER, to_user_id: THIRD, at: '2026-11-20T12:00:00Z', request_id: 'r1' },
  ],
  ...over,
});

const swapRow = (over: Partial<SwapRequestRow> = {}): SwapRequestRow => ({
  id: 'r9',
  group_id: G,
  kind: 'swap',
  requester_id: ME,
  target_id: OTHER,
  requester_shift_id: SECOND,
  offered_shift_ids: [FIRST],
  accepted_shift_id: null,
  message: 'Pode cobrir?',
  status: 'pending',
  undo_of: null,
  created_at: '2026-11-30T10:00:00Z',
  responded_at: null,
  expires_at: '2026-12-03T10:00:00Z',
  ...over,
});

const snap = (over: Partial<RemoteSnapshot> = {}): RemoteSnapshot => ({
  groups: [
    {
      id: G,
      name: 'Grupo Real',
      color: 'rose',
      kind: 'team',
      invite_code: 'GR-1234',
      timezone: 'America/Sao_Paulo',
      day_start: '07:00:00',
      night_start: '19:00:00',
      min_staff_day: 2,
      min_staff_night: 1,
      min_rest_hours: 11,
      min_change_notice_hours: 48,
    },
  ],
  members: [
    { group_id: G, user_id: ME, role: 'member', on_duty: true },
    { group_id: G, user_id: OTHER, role: 'member', on_duty: true },
  ],
  joinRequests: [],
  patterns: [rule()],
  patternRequests: [],
  people: [],
  ...over,
});
const byId = (s: { shifts: Shift[] }, id: string) => s.shifts.filter((x) => x.id === id);

describe('isRemoteShiftId', () => {
  it('só o id gerado por regra de grupo real', () => {
    expect(isRemoteShiftId(FIRST)).toBe(true);
    expect(isRemoteShiftId('sh_p1_2026120107')).toBe(false);
    expect(isRemoteShiftId('s_12')).toBe(false);
  });
});

describe('toOverrideShift', () => {
  it('monta o plantão com a cadeia em ordem e o dono original do primeiro evento', () => {
    const s = toOverrideShift(override(), ME);
    expect(s).toMatchObject({
      id: FIRST,
      groupId: G,
      scheduleId: PID,
      originalUserId: OTHER,
      assignedUserId: 'u1',
      status: 'swapped',
      period: 'day',
      kind: 'regular',
      startsAt: '2026-12-01T10:00:00.000Z',
      swapRequestId: 'r2',
    });
    expect(s.history?.map((h) => [h.type, h.fromUserId, h.toUserId, h.requestId])).toEqual([
      ['swap', OTHER, THIRD, 'r1'],
      ['cover', THIRD, 'u1', 'r2'],
    ]);
  });

  it('sem a cadeia (T-06) o dono original é o atual e não há histórico', () => {
    const s = toOverrideShift(override({ shift_transfers: [] }), OTHER);
    expect(s.assignedUserId).toBe(ME);
    expect(s.originalUserId).toBe(ME);
    expect('history' in s).toBe(false);
    expect(toOverrideShift(override({ shift_transfers: null }), ME).history).toBeUndefined();
  });

  it('evento só de contexto (extra) não define o dono original', () => {
    const s = toOverrideShift(
      override({
        shift_transfers: [
          { seq: 1, type: 'extra', from_user_id: OTHER, to_user_id: ME, at: '2026-11-20T12:00:00Z', request_id: null },
        ],
      }),
      ME,
    );
    expect(s.originalUserId).toBe('u1');
    expect(s.swapRequestId).toBeUndefined();
  });
});

describe('toSwapRequest', () => {
  it('converte ids de usuário e campos opcionais', () => {
    const r = toSwapRequest(
      swapRow({ kind: 'undo', undo_of: 'r1', accepted_shift_id: FIRST, responded_at: '2026-12-01T08:00:00Z' }),
      ME,
      NOW,
    );
    expect(r).toMatchObject({
      id: 'r9',
      kind: 'undo',
      undoOfSwapId: 'r1',
      requesterId: 'u1',
      targetId: OTHER,
      acceptedShiftId: FIRST,
      respondedAt: '2026-12-01T08:00:00Z',
      status: 'pending',
      message: 'Pode cobrir?',
    });
  });

  it('pendente cujo plantão já começou aparece como expirado; os demais status ficam', () => {
    const late = new Date('2026-12-03T10:00:00Z');
    expect(toSwapRequest(swapRow(), ME, late).status).toBe('expired');
    expect(toSwapRequest(swapRow({ status: 'accepted' }), ME, late).status).toBe('accepted');
  });
});

describe('markPendingSwaps', () => {
  const shifts = [{ id: SECOND }, { id: FIRST }] as Shift[];
  const swap = (over: Partial<SwapRequest>) =>
    ({ id: 'r9', requesterShiftId: SECOND, status: 'pending', ...over }) as SwapRequest;

  it('marca o plantão de quem pediu troca', () => {
    const out = markPendingSwaps(shifts, [swap({})]);
    expect(out.find((x) => x.id === SECOND)?.swapRequestId).toBe('r9');
    expect(out.find((x) => x.id === FIRST)?.swapRequestId).toBeUndefined();
  });

  it('ignora encerrados, desfazer/devolver e plantões do exemplo', () => {
    const none = [
      swap({ status: 'accepted' }),
      swap({ kind: 'undo' }),
      swap({ kind: 'return' }),
      swap({ requesterShiftId: 'sh_p1_2026120107' }),
    ];
    expect(markPendingSwaps(shifts, none)).toBe(shifts);
  });
});

describe('mergeRemote: trocas no banco (A-14)', () => {
  it('o plantão alterado vence o gerado e carrega a cadeia', () => {
    const s = mergeRemote(createSeedState(), snap({ overrides: [override()] }), ME, NOW);
    const mine = byId(s, FIRST);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ assignedUserId: 'u1', originalUserId: OTHER, status: 'swapped' });
    expect(mine[0].history).toHaveLength(2);
    // o vizinho gerado continua do dono da regra
    expect(byId(s, SECOND)[0]).toMatchObject({ assignedUserId: OTHER, status: 'scheduled' });
  });

  it('plantão com troca continua existindo mesmo se a regra mudou (P-02)', () => {
    const gone = snap({
      patterns: [rule({ active: false, ended_at: '2026-11-30T00:00:00Z' })],
      overrides: [override()],
    });
    const s = mergeRemote(createSeedState(), gone, ME, NOW);
    expect(byId(s, FIRST)).toHaveLength(1);
    expect(s.shifts.filter((x) => x.groupId === G && x.id !== FIRST)).toEqual([]);
  });

  it('é idempotente com plantões trocados e pedidos', () => {
    const sn = snap({ overrides: [override()], swapRequests: [swapRow(), swapRow({ id: 'r8', status: 'rejected' })] });
    const a = mergeRemote(createSeedState(), sn, ME, NOW);
    expect(mergeRemote(a, sn, ME, NOW)).toEqual(a);
    expect(a.swaps.filter((w) => w.id.startsWith('r'))).toHaveLength(2);
    expect(byId(a, SECOND)[0].swapRequestId).toBe('r9');
  });

  it('descarta trocas locais de grupo real, mantém as do exemplo e substitui os pedidos pelo banco', () => {
    const seed = createSeedState();
    const a = mergeRemote(seed, snap(), ME, NOW);
    const local: SwapRequest = {
      id: 'sw_local',
      requesterId: 'u1',
      targetId: OTHER,
      requesterShiftId: SECOND,
      offeredShiftIds: [],
      status: 'pending',
      createdAt: NOW.toISOString(),
    };
    const dirty = {
      ...a,
      swaps: [...a.swaps, local],
      shifts: a.shifts.map((x) =>
        x.id === SECOND ? { ...x, assignedUserId: ME, status: 'swapped' as const, swapRequestId: 'sw_local' } : x,
      ),
    };
    const s = mergeRemote(dirty, snap({ swapRequests: [swapRow({ id: 'r7' })] }), ME, NOW);
    expect(s.swaps.some((w) => w.id === 'sw_local')).toBe(false);
    expect(s.swaps.filter((w) => !seed.swaps.some((x) => x.id === w.id)).map((w) => w.id)).toEqual(['r7']);
    expect(s.swaps).toEqual(expect.arrayContaining(seed.swaps));
    expect(byId(s, SECOND)[0]).toMatchObject({ assignedUserId: OTHER, status: 'scheduled' });
  });
});

describe('mergeRemote: faltas, atestados e folgas no banco (A-15)', () => {
  const absRow = (over: Partial<ShiftAbsenceRow> = {}): ShiftAbsenceRow => ({
    shift_id: FIRST,
    group_id: G,
    user_id: ME,
    type: 'absence',
    note: 'Passei mal',
    created_by: ME,
    created_at: '2026-12-01T12:00:00Z',
    ...over,
  });
  const leaveRow = (over: Partial<LeaveRequestRow> = {}): LeaveRequestRow => ({
    id: 'lv-1',
    group_id: G,
    user_id: ME,
    shift_ids: [SECOND],
    reason: 'bank_hours',
    note: null,
    status: 'pending',
    manager_note: null,
    created_at: '2026-11-30T10:00:00Z',
    decided_at: null,
    decided_by: null,
    ...over,
  });
  const mine = (over: Partial<ShiftOverrideRow> = {}) => override({ shift_transfers: [], ...over });

  it('falta vem como "absent"; quem vê o registro de atestado enxerga "medical_leave"', () => {
    const rows = snap({ overrides: [mine({ status: 'absent' })], absences: [absRow({ type: 'medical_leave' })] });
    const s = mergeRemote(createSeedState(), rows, ME, NOW);
    expect(byId(s, FIRST)[0].status).toBe('medical_leave');
    expect(s.absences.find((a) => a.shiftId === FIRST)).toMatchObject({
      userId: 'u1',
      type: 'medical_certificate',
      note: 'Passei mal',
    });
  });

  it('colega comum (sem o registro) vê só "absent", e a folga aprovada aparece como day_off', () => {
    const s = mergeRemote(createSeedState(), snap({ overrides: [mine({ status: 'absent' })] }), ME, NOW);
    expect(byId(s, FIRST)[0].status).toBe('absent');
    expect(s.absences.some((a) => a.shiftId === FIRST)).toBe(false);
    const off = mergeRemote(createSeedState(), snap({ overrides: [mine({ status: 'day_off' })] }), ME, NOW);
    expect(byId(off, FIRST)[0].status).toBe('day_off');
  });

  it('pedidos de folga do banco entram; os locais de grupo real saem e os do exemplo ficam', () => {
    const base = createSeedState();
    const local = {
      ...base,
      leaves: [
        ...base.leaves,
        {
          id: 'lv-local',
          userId: 'u1',
          groupId: G,
          shiftIds: [FIRST],
          reason: 'other',
          status: 'pending',
          createdAt: '',
        },
      ],
      absences: [...base.absences, { id: 'ab-local', shiftId: FIRST, userId: 'u1', type: 'absence', createdAt: '' }],
    } as typeof base;
    const s = mergeRemote(
      local,
      snap({ leaves: [leaveRow({ status: 'approved', decided_by: OTHER, decided_at: 'x', manager_note: 'ok' })] }),
      ME,
      NOW,
    );
    expect(s.leaves.some((l) => l.id === 'lv-local')).toBe(false);
    expect(s.leaves.find((l) => l.id === 'lv-1')).toMatchObject({
      userId: 'u1',
      groupId: G,
      shiftIds: [SECOND],
      status: 'approved',
      decidedBy: OTHER,
      managerNote: 'ok',
    });
    expect(s.leaves.length).toBe(base.leaves.length + 1);
    expect(s.absences.some((a) => a.id === 'ab-local')).toBe(false);
    expect(s.absences.length).toBe(base.absences.length);
  });

  it('falta local de grupo real nunca volta: o status vem só do banco (T-08)', () => {
    const first = mergeRemote(createSeedState(), snap(), ME, NOW);
    const local = {
      ...first,
      shifts: first.shifts.map((x) => (x.id === FIRST ? { ...x, status: 'absent' as const } : x)),
    };
    const again = mergeRemote(local, snap(), ME, NOW);
    expect(byId(again, FIRST)[0].status).toBe('scheduled');
  });
});
