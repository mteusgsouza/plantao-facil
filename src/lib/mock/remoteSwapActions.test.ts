import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../groups/swapsApi';
import type { MockState, SwapRequest } from '../types';
import { createRemoteSwapActions, type SwapMockFallbacks } from './remoteSwapActions';

vi.mock('../groups/swapsApi');
const mocked = vi.mocked(api);

const AUTH = 'auth-1';
const REMOTE_SHIFT = 'sh_aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa_2026120107';
const LOCAL_SHIFT = 'sh_p1_2026120107';
const swap = (id: string, requesterShiftId: string): SwapRequest =>
  ({
    id,
    requesterShiftId,
    requesterId: 'u1',
    targetId: 'u2',
    offeredShiftIds: [],
    status: 'pending',
    createdAt: '',
  }) as SwapRequest;

function setup(authUserId: string | null = AUTH) {
  const mock: SwapMockFallbacks = {
    requestSwap: vi.fn(() => 'sw-mock'),
    requestUndo: vi.fn(() => 'un-mock'),
    requestReturn: vi.fn(() => 'rt-mock'),
    acceptSwap: vi.fn(() => ({ ok: true })),
    rejectSwap: vi.fn(),
    cancelSwap: vi.fn(),
  };
  const refresh = vi.fn(async () => {});
  const state = { swaps: [swap('rs', REMOTE_SHIFT), swap('ls', LOCAL_SHIFT)] } as MockState;
  const actions = createRemoteSwapActions({ getState: () => state, getAuthUserId: () => authUserId, refresh, mock });
  return { actions, mock, refresh };
}

const ok = <T>(data: T) => ({ ok: true as const, data });
const bad = { ok: false as const, error: 'Sem permissão.' };

beforeEach(() => {
  vi.resetAllMocks();
});

describe('requestSwap', () => {
  const input = { requesterShiftId: REMOTE_SHIFT, targetId: 'u1', offeredShiftIds: ['x'], message: '  oi  ' };

  it('plantão de grupo real vai ao Supabase com o uuid do colega e a mensagem limpa', async () => {
    mocked.requestSwapRemote.mockResolvedValue(ok('new-id'));
    const { actions, refresh } = setup();
    expect(await actions.requestSwap(input)).toEqual({ id: 'new-id' });
    expect(mocked.requestSwapRemote).toHaveBeenCalledWith({
      shiftId: REMOTE_SHIFT,
      targetId: AUTH,
      offeredShiftIds: ['x'],
      message: 'oi',
    });
    expect(refresh).toHaveBeenCalled();
  });

  it('sem mensagem manda vazio (o banco recusa) e erro do banco volta sem recarregar', async () => {
    mocked.requestSwapRemote.mockResolvedValue(bad);
    const { actions, refresh } = setup();
    expect(await actions.requestSwap({ ...input, message: undefined })).toEqual({ id: '', error: 'Sem permissão.' });
    expect(mocked.requestSwapRemote).toHaveBeenCalledWith(expect.objectContaining({ message: '' }));
    expect(refresh).not.toHaveBeenCalled();
  });

  it('plantão do exemplo, ou sem sessão, cai no mock', async () => {
    const a = setup();
    expect(await a.actions.requestSwap({ ...input, requesterShiftId: LOCAL_SHIFT })).toEqual({ id: 'sw-mock' });
    const b = setup(null);
    expect(await b.actions.requestSwap(input)).toEqual({ id: 'sw-mock' });
    expect(mocked.requestSwapRemote).not.toHaveBeenCalled();
  });
});

describe('requestUndo e requestReturn', () => {
  it('desfazer de troca real vai ao banco; o do exemplo, ao mock', async () => {
    mocked.requestUndoRemote.mockResolvedValue(ok('u-1'));
    const { actions, mock } = setup();
    expect(await actions.requestUndo({ swapId: 'rs', message: ' foi engano ' })).toEqual({ id: 'u-1' });
    expect(mocked.requestUndoRemote).toHaveBeenCalledWith('rs', 'foi engano');
    expect(await actions.requestUndo({ swapId: 'ls', message: 'x' })).toEqual({ id: 'un-mock' });
    expect(mock.requestUndo).toHaveBeenCalledTimes(1);
  });

  it('devolver plantão real vai ao banco com as datas oferecidas; falha volta em error', async () => {
    mocked.requestReturnRemote.mockResolvedValueOnce(ok('r-1')).mockResolvedValueOnce(bad);
    const { actions } = setup();
    const input = { shiftId: REMOTE_SHIFT, offeredShiftIds: ['a'], message: ' volta ' };
    expect(await actions.requestReturn(input)).toEqual({ id: 'r-1' });
    expect(mocked.requestReturnRemote).toHaveBeenCalledWith(REMOTE_SHIFT, ['a'], 'volta');
    expect(await actions.requestReturn(input)).toEqual({ id: '', error: 'Sem permissão.' });
    expect(await actions.requestReturn({ ...input, shiftId: LOCAL_SHIFT })).toEqual({ id: 'rt-mock' });
  });
});

describe('acceptSwap, rejectSwap e cancelSwap', () => {
  it('aceitar pedido real chama a transação do banco e recarrega; erro volta com a mensagem', async () => {
    mocked.acceptSwapRemote
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce({ ok: false, error: 'Você já tem plantão nesse horário.' });
    const { actions, refresh, mock } = setup();
    expect(await actions.acceptSwap('rs', 'sh_x')).toEqual({ ok: true });
    expect(mocked.acceptSwapRemote).toHaveBeenCalledWith('rs', 'sh_x');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(await actions.acceptSwap('rs')).toEqual({ ok: false, error: 'Você já tem plantão nesse horário.' });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(mock.acceptSwap).not.toHaveBeenCalled();
  });

  it('pedido do exemplo (ou desconhecido) usa o mock', async () => {
    const { actions, mock } = setup();
    expect(await actions.acceptSwap('ls', 'z')).toEqual({ ok: true });
    expect(mock.acceptSwap).toHaveBeenCalledWith('ls', 'z');
    expect(await actions.rejectSwap('ls')).toEqual({ ok: true });
    expect(await actions.cancelSwap('nope')).toEqual({ ok: true });
    expect(mock.rejectSwap).toHaveBeenCalledWith('ls');
    expect(mock.cancelSwap).toHaveBeenCalledWith('nope');
  });

  it('recusar e cancelar pedido real vão ao banco', async () => {
    mocked.rejectSwapRemote.mockResolvedValue(ok(null));
    mocked.cancelSwapRemote.mockResolvedValue(bad);
    const { actions, refresh } = setup();
    expect(await actions.rejectSwap('rs')).toEqual({ ok: true });
    expect(await actions.cancelSwap('rs')).toEqual({ ok: false, error: 'Sem permissão.' });
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
