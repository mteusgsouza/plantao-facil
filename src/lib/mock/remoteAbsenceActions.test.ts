import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../groups/absencesApi';
import type { Group, LeaveRequest, MockState } from '../types';
import { createRemoteAbsenceActions, type AbsenceMockFallbacks } from './remoteAbsenceActions';

vi.mock('../groups/absencesApi');
const mocked = vi.mocked(api);

const AUTH = 'auth-1';
const REMOTE_SHIFT = 'sh_aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa_2026120107';
const LOCAL_SHIFT = 'sh_p1_2026120107';
const leave = (id: string, groupId: string) => ({ id, groupId }) as LeaveRequest;

function setup(authUserId: string | null = AUTH) {
  const mock: AbsenceMockFallbacks = {
    markAbsence: vi.fn(() => 'ab-mock'),
    clearAbsence: vi.fn(),
    requestLeave: vi.fn(() => 'lv-mock'),
    cancelLeave: vi.fn(),
    decideLeave: vi.fn(() => ({ ok: true })),
  };
  const refresh = vi.fn(async () => {});
  const state = {
    groups: [{ id: 'gr', remote: true }, { id: 'gx' }] as Group[],
    leaves: [leave('rl', 'gr'), leave('ll', 'gx')],
  } as MockState;
  const actions = createRemoteAbsenceActions({ getState: () => state, getAuthUserId: () => authUserId, refresh, mock });
  return { actions, mock, refresh };
}

const ok = <T>(data: T) => ({ ok: true as const, data });
const bad = { ok: false as const, error: 'Sem permissão.' };

beforeEach(() => {
  vi.resetAllMocks();
});

describe('markAbsence / clearAbsence', () => {
  it('plantão de grupo real vai ao Supabase (atestado vira medical_leave, nota limpa) e recarrega', async () => {
    mocked.setShiftAbsenceRemote.mockResolvedValue(ok(null));
    const { actions, refresh } = setup();
    const r = await actions.markAbsence({ shiftId: REMOTE_SHIFT, type: 'medical_certificate', note: '  dor  ' });
    expect(r).toEqual({ id: REMOTE_SHIFT });
    expect(mocked.setShiftAbsenceRemote).toHaveBeenCalledWith(REMOTE_SHIFT, 'medical_leave', 'dor');
    expect(refresh).toHaveBeenCalled();
    await actions.markAbsence({ shiftId: REMOTE_SHIFT, type: 'absence' });
    expect(mocked.setShiftAbsenceRemote).toHaveBeenLastCalledWith(REMOTE_SHIFT, 'absence', null);
  });

  it('erro do banco volta com a mensagem e sem recarregar', async () => {
    mocked.setShiftAbsenceRemote.mockResolvedValue(bad);
    const { actions, refresh } = setup();
    expect(await actions.markAbsence({ shiftId: REMOTE_SHIFT, type: 'absence' })).toEqual({
      id: '',
      error: 'Sem permissão.',
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('plantão do exemplo, ou sem sessão, cai no mock', async () => {
    const a = setup();
    expect(await a.actions.markAbsence({ shiftId: LOCAL_SHIFT, type: 'absence' })).toEqual({ id: 'ab-mock' });
    const b = setup(null);
    expect(await b.actions.markAbsence({ shiftId: REMOTE_SHIFT, type: 'absence' })).toEqual({ id: 'ab-mock' });
    expect(mocked.setShiftAbsenceRemote).not.toHaveBeenCalled();
  });

  it('remover: remoto vai ao banco, exemplo é local', async () => {
    mocked.clearShiftAbsenceRemote.mockResolvedValue(ok(null));
    const { actions, mock, refresh } = setup();
    expect(await actions.clearAbsence(REMOTE_SHIFT)).toEqual({ ok: true });
    expect(refresh).toHaveBeenCalled();
    expect(await actions.clearAbsence(LOCAL_SHIFT)).toEqual({ ok: true });
    expect(mock.clearAbsence).toHaveBeenCalledWith(LOCAL_SHIFT);
  });
});

describe('pedidos de folga', () => {
  const input = { shiftIds: [REMOTE_SHIFT], reason: 'personal' as const, note: ' x ' };

  it('pedir: grupo real vai ao banco; erro volta sem recarregar', async () => {
    mocked.requestLeaveRemote.mockResolvedValueOnce(ok('novo')).mockResolvedValueOnce(bad);
    const { actions, refresh } = setup();
    expect(await actions.requestLeave(input)).toEqual({ id: 'novo' });
    expect(mocked.requestLeaveRemote).toHaveBeenCalledWith([REMOTE_SHIFT], 'personal', 'x');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(await actions.requestLeave(input)).toEqual({ id: '', error: 'Sem permissão.' });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('pedir com plantão do exemplo, ou sem plantão, cai no mock', async () => {
    const { actions, mock } = setup();
    expect(await actions.requestLeave({ ...input, shiftIds: [LOCAL_SHIFT] })).toEqual({ id: 'lv-mock' });
    expect(await actions.requestLeave({ ...input, shiftIds: [] })).toEqual({ id: 'lv-mock' });
    expect(mock.requestLeave).toHaveBeenCalledTimes(2);
  });

  it('cancelar e decidir: pedido de grupo real vai ao banco, o do exemplo é local', async () => {
    mocked.cancelLeaveRemote.mockResolvedValue(ok(null));
    mocked.decideLeaveRemote.mockResolvedValue(bad);
    const { actions, mock } = setup();
    expect(await actions.cancelLeave('rl')).toEqual({ ok: true });
    expect(await actions.cancelLeave('ll')).toEqual({ ok: true });
    expect(mock.cancelLeave).toHaveBeenCalledWith('ll');
    expect(await actions.decideLeave('rl', { approve: true, managerNote: 'ok' })).toEqual({
      ok: false,
      error: 'Sem permissão.',
    });
    expect(mocked.decideLeaveRemote).toHaveBeenCalledWith('rl', true, 'ok');
    await actions.decideLeave('ll', { approve: false });
    expect(mock.decideLeave).toHaveBeenCalledWith('ll', { approve: false });
  });
});
