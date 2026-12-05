import { describe, expect, it, vi } from 'vitest';
import type { Group } from '../types';
import { lookupInvite } from './invite';
import type { InviteMatch } from './rows';

const match: InviteMatch = {
  id: 'r1',
  name: 'UTI',
  color: 'teal',
  dayStart: '07:00',
  nightStart: '19:00',
  timezone: 'America/Sao_Paulo',
  memberCount: 3,
  managerName: 'Ana',
};
const local = { id: 'g1', name: 'Exemplo', inviteCode: 'EXE-1111' } as Group;

describe('lookupInvite', () => {
  it('acha no Supabase (código normalizado)', async () => {
    const find = vi.fn().mockResolvedValue({ ok: true, data: match });
    const r = await lookupInvite(' uti-4821 ', { localGroups: [], localDev: false, find });
    expect(find).toHaveBeenCalledWith('UTI-4821');
    expect(r).toEqual({ kind: 'remote', code: 'UTI-4821', match });
  });

  it('só procura nos grupos de exemplo em dev local', async () => {
    const find = vi.fn().mockResolvedValue({ ok: true, data: null });
    expect((await lookupInvite('exe-1111', { localGroups: [local], localDev: true, find })).kind).toBe('local');
    expect((await lookupInvite('exe-1111', { localGroups: [local], localDev: false, find })).kind).toBe('none');
  });

  it('entrada vazia não consulta', async () => {
    const find = vi.fn();
    expect((await lookupInvite('  ', { localGroups: [], localDev: true, find })).kind).toBe('none');
    expect(find).not.toHaveBeenCalled();
  });

  it('erro de rede (lançado ou devolvido) vira error', async () => {
    const down = vi.fn().mockRejectedValue(new Error('offline'));
    expect(await lookupInvite('X-1', { localGroups: [], localDev: false, find: down })).toEqual({
      kind: 'error',
      error: 'offline',
    });
    const bad = vi.fn().mockResolvedValue({ ok: false, error: 'boom' });
    expect((await lookupInvite('X-1', { localGroups: [], localDev: false, find: bad })).kind).toBe('error');
  });
});
