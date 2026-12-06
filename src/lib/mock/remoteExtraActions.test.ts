import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../groups/extrasApi';
import type { ExtraRequest, Group, MockState } from '../types';
import { createRemoteExtraActions, type ExtraMockFallbacks } from './remoteExtraActions';

vi.mock('../groups/extrasApi');
const mocked = vi.mocked(api);

const AUTH = 'auth-1';
const ex = (id: string, groupId: string) => ({ id, groupId }) as ExtraRequest;

function setup(authUserId: string | null = AUTH) {
  const mock: ExtraMockFallbacks = {
    createExtra: vi.fn(() => 'x-mock'),
    respondExtra: vi.fn(() => ({ ok: true })),
    offerExtra: vi.fn(() => 'eo-mock'),
    cancelExtraOffer: vi.fn(),
    decideExtraOffer: vi.fn(() => ({ ok: true })),
  };
  const refresh = vi.fn(async () => {});
  const state = {
    groups: [{ id: 'gr', remote: true }, { id: 'gx' }] as Group[],
    members: [
      { groupId: 'gr', userId: 'u1', role: 'manager' },
      { groupId: 'gr', userId: 'u2', role: 'member' },
      { groupId: 'gr', userId: 'u3', role: 'member' },
    ],
    shifts: [],
    personalEvents: [],
    absences: [],
    extras: [ex('rx', 'gr'), ex('lx', 'gx')],
    extraOffers: [
      { id: 'ro', groupId: 'gr' },
      { id: 'lo', groupId: 'gx' },
    ],
  } as unknown as MockState;
  const actions = createRemoteExtraActions({ getState: () => state, getAuthUserId: () => authUserId, refresh, mock });
  return { actions, mock, refresh };
}

const ok = <T>(data: T) => ({ ok: true as const, data });
const bad = { ok: false as const, error: 'Sem vaga.' };
const input = {
  groupId: 'gr',
  date: '2026-12-10',
  startsAt: '2026-12-10T10:00:00.000Z',
  endsAt: '2026-12-10T22:00:00.000Z',
  period: 'day' as const,
  slots: 2,
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe('createExtra', () => {
  it('grupo real: manda a data, tira o próprio gerente dos convidados e recarrega', async () => {
    mocked.createExtraRemote.mockResolvedValue(ok('new-id'));
    const { actions, refresh } = setup();
    const r = await actions.createExtra({ ...input, note: '  oi ', inviteUserIds: ['u1', 'u2'] });
    expect(r).toEqual({ id: 'new-id' });
    expect(mocked.createExtraRemote).toHaveBeenCalledWith({
      groupId: 'gr',
      date: '2026-12-10',
      period: 'day',
      slots: 2,
      invitedUserIds: ['u2'],
      note: 'oi',
    });
    expect(refresh).toHaveBeenCalled();
  });

  it('sem convidados escolhidos convida todos os livres (E-02)', async () => {
    mocked.createExtraRemote.mockResolvedValue(ok('n'));
    const { actions } = setup();
    await actions.createExtra(input);
    expect(mocked.createExtraRemote.mock.calls[0][0].invitedUserIds).toEqual(['u2', 'u3']);
  });

  it('erro do banco volta com a mensagem; exemplo e sem sessão caem no mock', async () => {
    mocked.createExtraRemote.mockResolvedValue(bad);
    const { actions, refresh, mock } = setup();
    expect(await actions.createExtra(input)).toEqual({ id: '', error: 'Sem vaga.' });
    expect(refresh).not.toHaveBeenCalled();
    expect(await actions.createExtra({ ...input, groupId: 'gx' })).toEqual({ id: 'x-mock' });
    const off = setup(null);
    expect(await off.actions.createExtra(input)).toEqual({ id: 'x-mock' });
    expect(mock.createExtra).toHaveBeenCalledTimes(1);
  });
});

describe('respondExtra / cancelExtra', () => {
  it('a própria pessoa aceita ou recusa no banco', async () => {
    mocked.respondExtraRemote.mockResolvedValue(ok(null));
    const { actions, refresh } = setup();
    expect(await actions.respondExtra('rx', 'u1', 'accepted')).toEqual({ ok: true });
    expect(mocked.respondExtraRemote).toHaveBeenLastCalledWith('rx', true);
    await actions.respondExtra('rx', 'u1', 'declined');
    expect(mocked.respondExtraRemote).toHaveBeenLastCalledWith('rx', false);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('em grupo real ninguém responde por outra pessoa nem volta a "pendente"', async () => {
    const { actions } = setup();
    expect((await actions.respondExtra('rx', 'u2', 'accepted')).ok).toBe(false);
    expect((await actions.respondExtra('rx', 'u1', 'pending')).ok).toBe(false);
    expect(mocked.respondExtraRemote).not.toHaveBeenCalled();
  });

  it('erro do banco (vaga, sobreposição) chega à tela; exemplo vai ao mock', async () => {
    mocked.respondExtraRemote.mockResolvedValue(bad);
    const { actions, mock } = setup();
    expect(await actions.respondExtra('rx', 'u1', 'accepted')).toEqual({ ok: false, error: 'Sem vaga.' });
    await actions.respondExtra('lx', 'u2', 'accepted');
    expect(mock.respondExtra).toHaveBeenCalledWith('lx', 'u2', 'accepted');
  });

  it('cancelar: só extra de grupo real', async () => {
    mocked.cancelExtraRemote.mockResolvedValue(ok(null));
    const { actions, refresh } = setup();
    expect(await actions.cancelExtra('rx')).toEqual({ ok: true });
    expect(refresh).toHaveBeenCalled();
    expect((await actions.cancelExtra('lx')).ok).toBe(false);
  });
});

describe('ofertas de extra', () => {
  const slots = [{ date: '2026-12-10', period: 'day' as const }];

  it('oferecer em grupo real vai ao banco; exemplo ao mock', async () => {
    mocked.createExtraOfferRemote.mockResolvedValue(ok('o1'));
    const { actions, mock } = setup();
    expect(await actions.offerExtra({ groupId: 'gr', slots, note: ' oi ' })).toEqual({ id: 'o1' });
    expect(mocked.createExtraOfferRemote).toHaveBeenCalledWith('gr', slots, 'oi');
    expect(await actions.offerExtra({ groupId: 'gx', slots })).toEqual({ id: 'eo-mock' });
    expect(mock.offerExtra).toHaveBeenCalled();
    mocked.createExtraOfferRemote.mockResolvedValue(bad);
    expect(await actions.offerExtra({ groupId: 'gr', slots })).toEqual({ id: '', error: 'Sem vaga.' });
  });

  it('cancelar e decidir seguem o grupo da oferta', async () => {
    mocked.cancelExtraOfferRemote.mockResolvedValue(ok(null));
    mocked.decideExtraOfferRemote.mockResolvedValue(ok(null));
    const { actions, mock } = setup();
    expect(await actions.cancelExtraOffer('ro')).toEqual({ ok: true });
    expect(mocked.cancelExtraOfferRemote).toHaveBeenCalledWith('ro');
    expect(await actions.cancelExtraOffer('lo')).toEqual({ ok: true });
    expect(mock.cancelExtraOffer).toHaveBeenCalledWith('lo');
    expect(await actions.decideExtraOffer('ro', { approvedSlots: slots, managerNote: 'ok' })).toEqual({ ok: true });
    expect(mocked.decideExtraOfferRemote).toHaveBeenCalledWith('ro', slots, 'ok');
    await actions.decideExtraOffer('lo', { approvedSlots: [] });
    expect(mock.decideExtraOffer).toHaveBeenCalledWith('lo', { approvedSlots: [] });
  });
});
