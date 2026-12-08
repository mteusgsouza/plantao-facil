import { describe, expect, it } from 'vitest';
import { patternSummary } from './patternSummary';

describe('patternSummary', () => {
  it('plantão de 12h no mesmo dia e atravessando a noite', () => {
    expect(patternSummary({ label: '12x36', startTime: '07:00', dutyHours: 12 })).toBe('12x36 · das 07h às 19h');
    expect(patternSummary({ label: '12x36', startTime: '19:00', dutyHours: 12 })).toBe(
      '12x36 · das 19h às 07h do dia seguinte',
    );
  });
  it('24h diz a duração e o término no dia seguinte', () => {
    expect(patternSummary({ label: '24x72', startTime: '20:00', dutyHours: 24 })).toBe(
      '24x72 · 24h, das 20h às 20h do dia seguinte',
    );
  });
});
