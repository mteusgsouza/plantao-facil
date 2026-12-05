import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('../supabase/client', () => ({ supabaseBrowser: () => ({ rpc }) }));

import {
  acceptSwapRemote,
  cancelSwapRemote,
  expireSwapRequestsRemote,
  rejectSwapRemote,
  requestReturnRemote,
  requestSwapRemote,
  requestUndoRemote,
} from './swapsApi';

beforeEach(() => {
  rpc.mockReset();
});

describe('RPCs de troca', () => {
  it('mapeiam os argumentos para os parâmetros do banco', async () => {
    rpc.mockResolvedValue({ data: 'id-1', error: null });
    await requestSwapRemote({ shiftId: 's', targetId: 't', offeredShiftIds: ['a'], message: 'm' });
    expect(rpc).toHaveBeenLastCalledWith('request_swap', {
      p_shift: 's',
      p_target: 't',
      p_offered: ['a'],
      p_message: 'm',
    });
    await requestUndoRemote('w', 'm');
    expect(rpc).toHaveBeenLastCalledWith('request_undo', { p_swap: 'w', p_message: 'm' });
    await requestReturnRemote('s', ['a'], 'm');
    expect(rpc).toHaveBeenLastCalledWith('request_return', { p_shift: 's', p_offered: ['a'], p_message: 'm' });
    await acceptSwapRemote('w', 'c');
    expect(rpc).toHaveBeenLastCalledWith('accept_swap', { p_swap: 'w', p_accepted: 'c' });
    await acceptSwapRemote('w');
    expect(rpc).toHaveBeenLastCalledWith('accept_swap', { p_swap: 'w', p_accepted: null });
    await rejectSwapRemote('w');
    expect(rpc).toHaveBeenLastCalledWith('reject_swap', { p_swap: 'w' });
    await cancelSwapRemote('w');
    expect(rpc).toHaveBeenLastCalledWith('cancel_swap', { p_swap: 'w' });
  });

  it('erro do banco vira ApiResult com a mensagem; sucesso traz os dados', async () => {
    rpc.mockResolvedValueOnce({ data: 'novo', error: null }).mockResolvedValueOnce({
      data: null,
      error: { message: 'Pedido não está mais pendente.' },
    });
    expect(await rejectSwapRemote('w')).toEqual({ ok: true, data: 'novo' });
    expect(await rejectSwapRemote('w')).toEqual({ ok: false, error: 'Pedido não está mais pendente.' });
  });

  it('expirar nunca lança', async () => {
    rpc.mockImplementation(() => Promise.reject(new Error('offline')));
    expect(await expireSwapRequestsRemote()).toBeUndefined();
    expect(rpc.mock.calls[0]).toEqual(['expire_swap_requests']);
  });
});
