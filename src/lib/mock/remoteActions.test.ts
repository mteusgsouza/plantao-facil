import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../groups/api';
import type { Group, MockState, PatternDraft } from '../types';
import { createRemoteActions, type MockFallbacks } from './remoteActions';

vi.mock('../groups/api');
const mocked = vi.mocked(api);

const AUTH = 'auth-1';
const draft: PatternDraft = { kind: 'cycle', startTime: '07:00', dutyHours: 12, cycleHours: 48, label: '12x36' };
const group = (id: string, remote: boolean): Group =>
  ({ id, color: 'teal', name: id, inviteCode: `${id}-1`, remote }) as Group;

function setup(state: Partial<MockState>, authUserId: string | null = AUTH) {
  const mock: MockFallbacks = {
    createGroup: vi.fn(() => 'mock-g'),
    requestPattern: vi.fn(() => ({ id: 'mock-pr', applied: false })),
    cancelPatternRequest: vi.fn(),
    decidePattern: vi.fn(() => ({ ok: true })),
    updateGroup: vi.fn(),
    setMemberRole: vi.fn(),
    setMyOnDuty: vi.fn(() => ({ ok: true })),
  };
  const refresh = vi.fn(async () => {});
  const setActiveGroupId = vi.fn();
  const full = { groups: [], patternRequests: [], ...state } as MockState;
  const actions = createRemoteActions({
    getState: () => full,
    getAuthUserId: () => authUserId,
    refresh,
    setActiveGroupId,
    mock,
  });
  return { actions, mock, refresh, setActiveGroupId };
}

const ok = <T>(data: T) => ({ ok: true as const, data });
const bad = { ok: false as const, error: 'Sem permissão.' };

beforeEach(() => vi.resetAllMocks());

describe('createGroup', () => {
  const input = { name: ' UTI ', dayStart: '07:00', nightStart: '19:00', minStaffDay: 2, minStaffNight: 1 };

  it('com sessão cria no Supabase com a próxima cor livre, recarrega e ativa', async () => {
    mocked.createGroupRemote.mockResolvedValue(ok('new-id'));
    const { actions, refresh, setActiveGroupId } = setup({
      groups: [group('a', true)].map((g) => ({ ...g, color: 'teal' })),
    });
    expect(await actions.createGroup(input)).toBe('new-id');
    expect(mocked.createGroupRemote).toHaveBeenCalledWith(expect.objectContaining({ name: 'UTI', color: 'rose' }));
    expect(refresh).toHaveBeenCalled();
    expect(setActiveGroupId).toHaveBeenCalledWith('new-id');
  });

  it('nome vazio não chama o banco; falha lança com a mensagem', async () => {
    const { actions } = setup({});
    expect(await actions.createGroup({ ...input, name: '  ' })).toBe('');
    mocked.createGroupRemote.mockResolvedValue(bad);
    await expect(actions.createGroup(input)).rejects.toThrow('Sem permissão.');
  });

  it('sem sessão cai no mock', async () => {
    const { actions, mock } = setup({}, null);
    expect(await actions.createGroup(input)).toBe('mock-g');
    expect(mock.createGroup).toHaveBeenCalled();
  });
});

describe('requestPattern', () => {
  it('join por convite (grupo ainda fora do estado) vai ao Supabase', async () => {
    mocked.requestJoinRemote.mockResolvedValue(ok('req-1'));
    const { actions, refresh } = setup({});
    const r = await actions.requestPattern({ groupId: 'r1', kind: 'join', pattern: draft, inviteCode: 'UTI-1' });
    expect(r).toEqual({ id: 'req-1', applied: false });
    expect(mocked.requestJoinRemote).toHaveBeenCalledWith('UTI-1', draft);
    expect(refresh).toHaveBeenCalled();
  });

  it('erro do banco volta em error', async () => {
    mocked.requestJoinRemote.mockResolvedValue({ ok: false, error: 'Você já participa deste grupo.' });
    const { actions } = setup({});
    const r = await actions.requestPattern({ groupId: 'r1', kind: 'join', pattern: draft, inviteCode: 'UTI-1' });
    expect(r).toEqual({ id: '', applied: false, error: 'Você já participa deste grupo.' });
  });

  it('change em grupo remoto vai ao banco (aplica direto ou vira pedido); em grupo do mock usa o fluxo local', async () => {
    mocked.requestPatternRemote.mockResolvedValue(ok({ applied: true, id: 'p-1' }));
    const { actions, mock, refresh } = setup({ groups: [group('r1', true), group('g1', false)] });
    expect(await actions.requestPattern({ groupId: 'r1', kind: 'change', pattern: draft })).toEqual({
      id: 'p-1',
      applied: true,
    });
    expect(mocked.requestPatternRemote).toHaveBeenCalledWith('r1', draft);
    expect(refresh).toHaveBeenCalled();
    mocked.requestPatternRemote.mockResolvedValue(ok({ applied: false, id: 'pr-9' }));
    expect(await actions.requestPattern({ groupId: 'r1', kind: 'change', pattern: draft })).toEqual({
      id: 'pr-9',
      applied: false,
    });
    expect(await actions.requestPattern({ groupId: 'g1', kind: 'join', pattern: draft })).toEqual({
      id: 'mock-pr',
      applied: false,
    });
    expect(mock.requestPattern).toHaveBeenCalledTimes(1);
  });

  it('change em grupo remoto com erro do banco devolve error e não recarrega', async () => {
    mocked.requestPatternRemote.mockResolvedValue({
      ok: false,
      error: 'Quem só gerencia o grupo não tem escala de plantão.',
    });
    const { actions, refresh } = setup({ groups: [group('r1', true)] });
    expect(await actions.requestPattern({ groupId: 'r1', kind: 'change', pattern: draft })).toEqual({
      id: '',
      applied: false,
      error: 'Quem só gerencia o grupo não tem escala de plantão.',
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('pedidos e grupo', () => {
  const state = {
    groups: [group('r1', true), group('g1', false)],
    patternRequests: [
      { id: 'rr', groupId: 'r1', kind: 'join' },
      { id: 'rc', groupId: 'r1', kind: 'change' },
      { id: 'mr', groupId: 'g1', kind: 'join' },
    ],
  } as unknown as Partial<MockState>;

  it('cancelar e decidir: remoto vai ao banco, mock fica local', async () => {
    mocked.cancelJoinRemote.mockResolvedValue(ok(null));
    mocked.decideJoinRemote.mockResolvedValue(bad);
    const { actions, mock, refresh } = setup(state);
    expect(await actions.cancelPatternRequest('rr')).toEqual({ ok: true });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(await actions.decidePattern('rr', { decision: 'approved' })).toEqual({ ok: false, error: 'Sem permissão.' });
    expect(mocked.decideJoinRemote).toHaveBeenCalledWith('rr', true, undefined);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(await actions.cancelPatternRequest('mr')).toEqual({ ok: true });
    expect(mock.cancelPatternRequest).toHaveBeenCalledWith('mr');
    expect(await actions.decidePattern('mr', { decision: 'rejected' })).toEqual({ ok: true });
    expect(mock.decidePattern).toHaveBeenCalled();
  });

  it('pedido de mudança remoto usa as RPCs de escala', async () => {
    mocked.cancelPatternRemote.mockResolvedValue(ok(null));
    mocked.decidePatternRemote.mockResolvedValue(ok(null));
    const { actions, refresh } = setup(state);
    expect(await actions.cancelPatternRequest('rc')).toEqual({ ok: true });
    expect(mocked.cancelPatternRemote).toHaveBeenCalledWith('rc');
    expect(await actions.decidePattern('rc', { decision: 'rejected', note: 'Falta gente' })).toEqual({ ok: true });
    expect(mocked.decidePatternRemote).toHaveBeenCalledWith('rc', false, 'Falta gente');
    expect(mocked.cancelJoinRemote).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('faço plantão: grupo real vai ao banco e aplica só a parte local; grupo de exemplo usa o mock', async () => {
    mocked.setMyOnDutyRemote.mockResolvedValue(ok(null));
    const { actions, mock, refresh } = setup(state);
    expect(await actions.setMyOnDuty('r1', false)).toEqual({ ok: true });
    expect(mocked.setMyOnDutyRemote).toHaveBeenCalledWith('r1', false);
    expect(refresh).toHaveBeenCalled();
    expect(mock.setMyOnDuty).toHaveBeenCalledWith('r1', false, true);
    await actions.setMyOnDuty('g1', true);
    expect(mock.setMyOnDuty).toHaveBeenCalledWith('g1', true, false);
    mocked.setMyOnDutyRemote.mockResolvedValue(bad);
    expect(await actions.setMyOnDuty('r1', true)).toEqual({ ok: false, error: 'Sem permissão.' });
  });

  it('papel e configurações: traduz u1 para o uuid e respeita mock x remoto', async () => {
    mocked.setMemberRoleRemote.mockResolvedValue(ok(null));
    mocked.updateGroupRemote.mockResolvedValue(ok(null));
    const { actions, mock } = setup(state);
    await actions.setMemberRole('r1', 'u1', 'manager');
    expect(mocked.setMemberRoleRemote).toHaveBeenCalledWith('r1', AUTH, 'manager');
    await actions.setMemberRole('g1', 'u2', 'member');
    expect(mock.setMemberRole).toHaveBeenCalledWith('g1', 'u2', 'member');
    expect(await actions.updateGroup('r1', { name: 'Novo' })).toEqual({ ok: true });
    expect(mocked.updateGroupRemote).toHaveBeenCalledWith('r1', { name: 'Novo' });
    expect(await actions.updateGroup('g1', { name: 'Novo' })).toEqual({ ok: true });
    expect(mock.updateGroup).toHaveBeenCalled();
  });
});
