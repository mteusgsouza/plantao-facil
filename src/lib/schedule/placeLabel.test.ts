import { describe, expect, it } from 'vitest';
import { whereLabel } from './placeLabel';

describe('whereLabel', () => {
  it('grupos de equipe', () => {
    expect(whereLabel([{ name: 'UTI' }])).toBe('no grupo UTI');
    expect(whereLabel([{ name: 'UTI' }, { name: 'PS' }, { name: 'UTI' }])).toBe('nos grupos UTI e PS');
  });
  it('escalas pessoais', () => {
    expect(whereLabel([{ name: 'Hospital X', personal: true }])).toBe('na escala pessoal Hospital X');
    expect(
      whereLabel([
        { name: 'A', personal: true },
        { name: 'B', personal: true },
      ]),
    ).toBe('nas escalas pessoais A e B');
  });
  it('mistura e sem nome', () => {
    expect(whereLabel([{ name: 'UTI' }, { name: 'Hospital X', personal: true }])).toBe('em UTI e Hospital X');
    expect(whereLabel([])).toBe('em outro grupo');
    expect(whereLabel([{ name: '' }])).toBe('em outro grupo');
  });
});
