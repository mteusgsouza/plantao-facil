import { describe, expect, it } from 'vitest';
import { shiftHeadline, timeLeftLabel } from './shiftHeadline';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);

describe('timeLeftLabel', () => {
  it('horas e minutos', () => {
    expect(timeLeftLabel(at(1, 19), at(1, 14, 40))).toBe('faltam 4h20');
    expect(timeLeftLabel(at(1, 19), at(1, 15))).toBe('faltam 4h');
  });
  it('singular em 1h e 1 min', () => {
    expect(timeLeftLabel(at(1, 19), at(1, 18))).toBe('falta 1h');
    expect(timeLeftLabel(at(1, 19), at(1, 18, 59))).toBe('falta 1 min');
    expect(timeLeftLabel(at(1, 19), at(1, 17, 50))).toBe('faltam 1h10');
  });
  it('menos de uma hora em minutos, mínimo 1', () => {
    expect(timeLeftLabel(at(1, 19), at(1, 18, 25))).toBe('faltam 35 min');
    expect(timeLeftLabel(at(1, 19), at(1, 19))).toBe('falta 1 min');
  });
});

describe('shiftHeadline', () => {
  it('em andamento: "Você está de plantão" com fim e tempo restante', () => {
    expect(shiftHeadline(at(1, 7), at(1, 19), at(1, 14, 40))).toEqual({
      ongoing: true,
      eyebrow: 'Você está de plantão',
      title: 'até 19h · faltam 4h20',
    });
  });
  it('noturno que vira o dia continua em andamento de madrugada', () => {
    expect(shiftHeadline(at(1, 19), at(2, 7), at(2, 3)).title).toBe('até 07h · faltam 4h');
  });
  it('futuro: hoje, amanhã ou dia por extenso', () => {
    expect(shiftHeadline(at(1, 19), at(2, 7), at(1, 10))).toMatchObject({
      ongoing: false,
      eyebrow: 'Próximo plantão',
      title: 'hoje às 19h',
    });
    expect(shiftHeadline(at(2, 7), at(2, 19), at(1, 10)).title).toBe('amanhã às 07h');
    expect(shiftHeadline(at(4, 7), at(4, 19), at(1, 10)).title).toBe('sexta-feira, 4 de dezembro · 07h');
  });
});
