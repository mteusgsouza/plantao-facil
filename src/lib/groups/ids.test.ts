import { describe, expect, it } from 'vitest';
import { toLocalUserId, toRemoteUserId } from './ids';

describe('ids', () => {
  it('traduz o usuário logado nos dois sentidos', () => {
    expect(toLocalUserId('abc', 'abc')).toBe('u1');
    expect(toRemoteUserId('u1', 'abc')).toBe('abc');
  });
  it('mantém os demais ids', () => {
    expect(toLocalUserId('xyz', 'abc')).toBe('xyz');
    expect(toRemoteUserId('xyz', 'abc')).toBe('xyz');
  });
});
