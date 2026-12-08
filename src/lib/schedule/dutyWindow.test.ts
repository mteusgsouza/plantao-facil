import { describe, expect, it } from 'vitest';
import { dutyPhrase, dutyWindow } from './dutyWindow';

describe('dutyWindow / dutyPhrase', () => {
  it('mesmo dia', () => {
    expect(dutyPhrase('07:00', 12)).toBe('Plantão das 07h às 19h');
    expect(dutyWindow('07:30', 6)).toBe('das 07h30 às 13h30');
  });
  it('cruza a meia-noite', () => {
    expect(dutyPhrase('20:00', 12)).toBe('Plantão das 20h às 08h do dia seguinte');
  });
  it('24h', () => {
    expect(dutyPhrase('20:00', 24)).toBe('Plantão de 24h: das 20h às 20h do dia seguinte');
    expect(dutyWindow('20:00', 24)).toBe('24h, das 20h às 20h do dia seguinte');
  });
  it('mais de 24h', () => {
    expect(dutyWindow('20:00', 36)).toBe('36h, das 20h às 08h de 2 dias depois');
  });
});
