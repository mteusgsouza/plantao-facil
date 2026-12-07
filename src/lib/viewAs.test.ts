import { describe, expect, it } from 'vitest';
import { effectiveViewAs } from './viewAs';

describe('effectiveViewAs', () => {
  it('gerente do grupo ativo vê como gerente', () => {
    expect(effectiveViewAs(true)).toBe('manager');
  });
  it('quem não é gerente do grupo ativo vê como membro', () => {
    expect(effectiveViewAs(false)).toBe('member');
  });
});
