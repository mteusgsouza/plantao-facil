import { describe, expect, it } from 'vitest';
import { endOf, hhmmLabel, startPresets } from './startPresets';

describe('startPresets', () => {
  it('início padrão de cada turno, +30 min e +1h, em ordem', () => {
    expect(startPresets('07:00', '19:00')).toEqual(['07:00', '07:30', '08:00', '19:00', '19:30', '20:00']);
  });
  it('sem repetir e voltando no dia', () => {
    expect(startPresets('07:00', '07:30')).toEqual(['07:00', '07:30', '08:00', '08:30']);
    expect(startPresets('07:00', '23:30')).toEqual(['00:00', '00:30', '07:00', '07:30', '08:00', '23:30']);
  });
});

describe('hhmmLabel', () => {
  it('hora cheia e com minutos', () => {
    expect(hhmmLabel('07:00')).toBe('07h');
    expect(hhmmLabel('07:30')).toBe('07h30');
  });
});

describe('endOf', () => {
  it('soma a duração e vira o dia', () => {
    expect(endOf('07:30', 12)).toBe('19:30');
    expect(endOf('19:00', 12)).toBe('07:00');
    expect(endOf('08:00', 24)).toBe('08:00');
  });
});
