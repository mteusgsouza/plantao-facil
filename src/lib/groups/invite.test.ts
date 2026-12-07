import { describe, expect, it, vi } from 'vitest';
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

describe('lookupInvite', () => {
  it('acha no Supabase (código normalizado)', async () => {
    const find = vi.fn().mockResolvedValue({ ok: true, data: match });
    const r = await lookupInvite(' uti-4821 ', { find });
    expect(find).toHaveBeenCalledWith('UTI-4821');
    expect(r).toEqual({ kind: 'remote', code: 'UTI-4821', match });
  });

  it('código que o banco não conhece é "none"', async () => {
    const find = vi.fn().mockResolvedValue({ ok: true, data: null });
    expect((await lookupInvite('exe-1111', { find })).kind).toBe('none');
  });

  it('entrada vazia não consulta', async () => {
    const find = vi.fn();
    expect((await lookupInvite('  ', { find })).kind).toBe('none');
    expect(find).not.toHaveBeenCalled();
  });

  it('erro de rede (lançado ou devolvido) vira error', async () => {
    const down = vi.fn().mockRejectedValue(new Error('offline'));
    expect(await lookupInvite('X-1', { find: down })).toEqual({
      kind: 'error',
      error: 'offline',
    });
    const bad = vi.fn().mockResolvedValue({ ok: false, error: 'boom' });
    expect((await lookupInvite('X-1', { find: bad })).kind).toBe('error');
  });
});
