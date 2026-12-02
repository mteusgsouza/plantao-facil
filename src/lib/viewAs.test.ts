import { describe, expect, it } from 'vitest';
import { effectiveViewAs } from './viewAs';

describe('effectiveViewAs', () => {
  it('em ambiente local devolve a visão salva, seja qual for o papel', () => {
    expect(effectiveViewAs({ saved: 'manager', isManagerOfActive: false, devToolsEnabled: true })).toBe('manager');
    expect(effectiveViewAs({ saved: 'member', isManagerOfActive: true, devToolsEnabled: true })).toBe('member');
  });
  it('em produção segue o papel no grupo ativo e ignora a visão salva', () => {
    expect(effectiveViewAs({ saved: 'member', isManagerOfActive: true, devToolsEnabled: false })).toBe('manager');
    expect(effectiveViewAs({ saved: 'manager', isManagerOfActive: false, devToolsEnabled: false })).toBe('member');
  });
});
