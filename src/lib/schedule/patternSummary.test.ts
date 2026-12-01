import { describe, expect, it } from 'vitest';
import { dutyRange, patternSummary } from './patternSummary';

describe('patternSummary', () => {
  it('diurno e noturno de 12h', () => {
    expect(dutyRange('07:00', 12)).toBe('07h–19h');
    expect(dutyRange('19:00', 12)).toBe('19h–07h');
  });
  it('24h termina na mesma hora e minutos aparecem', () => {
    expect(dutyRange('07:00', 24)).toBe('07h–07h');
    expect(dutyRange('07:30', 6)).toBe('07h30–13h30');
  });
  it('junta o rótulo e o horário', () => {
    expect(patternSummary({ label: '12x36', startTime: '07:00', dutyHours: 12 })).toBe('12x36 · 07h–19h');
  });
});
