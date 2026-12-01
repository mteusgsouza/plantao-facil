import { describe, expect, it } from 'vitest';
import { fmtName, freeMembersForState } from './internal';
import { createSeedState } from './seed';

const s = createSeedState();

describe('mock/internal', () => {
  it('fmtName devolve o nome ou "Alguém"', () => {
    expect(fmtName(s, 'u1')).toBe('Mateus Lima');
    expect(fmtName(s, 'nada')).toBe('Alguém');
  });
  it('freeMembersForState lista os membros do grupo com disponibilidade', () => {
    const r = freeMembersForState(
      s,
      'g1',
      new Date(2026, 11, 4, 7).toISOString(),
      new Date(2026, 11, 4, 19).toISOString(),
    );
    expect(r.find((m) => m.userId === 'u1')?.available).toBe(true);
    expect(r.find((m) => m.userId === 'u6')?.available).toBe(false);
    expect(freeMembersForState(s, 'nada', '2026-12-04T10:00:00Z', '2026-12-04T11:00:00Z')).toEqual([]);
  });
});
