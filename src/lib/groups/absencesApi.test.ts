import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('../supabase/client', () => ({ supabaseBrowser: () => ({ rpc }) }));

import {
  cancelLeaveRemote,
  clearShiftAbsenceRemote,
  decideLeaveRemote,
  requestLeaveRemote,
  setShiftAbsenceRemote,
} from './absencesApi';

beforeEach(() => {
  rpc.mockReset();
  rpc.mockResolvedValue({ data: null, error: null });
});

describe('RPCs de falta, atestado e folga', () => {
  it('mapeiam os argumentos para os parâmetros do banco', async () => {
    await setShiftAbsenceRemote('s', 'medical_leave', 'n');
    expect(rpc).toHaveBeenLastCalledWith('set_shift_absence', { p_shift: 's', p_type: 'medical_leave', p_note: 'n' });
    await clearShiftAbsenceRemote('s');
    expect(rpc).toHaveBeenLastCalledWith('clear_shift_absence', { p_shift: 's' });
    await requestLeaveRemote(['a', 'b'], 'other', null);
    expect(rpc).toHaveBeenLastCalledWith('request_leave', { p_shifts: ['a', 'b'], p_reason: 'other', p_note: null });
    await cancelLeaveRemote('l');
    expect(rpc).toHaveBeenLastCalledWith('cancel_leave', { p_id: 'l' });
    await decideLeaveRemote('l', true, 'ok');
    expect(rpc).toHaveBeenLastCalledWith('decide_leave', { p_id: 'l', p_approve: true, p_note: 'ok' });
    await decideLeaveRemote('l', false);
    expect(rpc).toHaveBeenLastCalledWith('decide_leave', { p_id: 'l', p_approve: false, p_note: null });
  });

  it('erro do banco vira ApiResult com a mensagem em pt-BR', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'Esse plantão já começou.' } });
    expect(await requestLeaveRemote(['a'], 'other', null)).toEqual({ ok: false, error: 'Esse plantão já começou.' });
  });
});
