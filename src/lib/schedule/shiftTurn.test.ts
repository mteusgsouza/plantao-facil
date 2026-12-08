import { describe, expect, it } from 'vitest';
import { isFullDayShift, shiftDurationHours, shiftTimeLabel, shiftTurnLabel } from './shiftTurn';

const mk = (a: string, b: string, period: 'day' | 'night' = 'night') => ({
  startsAt: new Date(a),
  endsAt: new Date(b),
  period,
});
// 2026-12-08 é terça.
const full = mk('2026-12-08T20:00:00', '2026-12-09T20:00:00');
const night = mk('2026-12-08T19:00:00', '2026-12-09T07:00:00');
const day = mk('2026-12-08T07:00:00', '2026-12-08T19:00:00', 'day');

describe('shiftTurn', () => {
  it('duração em horas', () => {
    expect(shiftDurationHours(full)).toBe(24);
    expect(shiftDurationHours(day)).toBe(12);
  });
  it('24h ou mais é plantão de dia inteiro', () => {
    expect(isFullDayShift(full)).toBe(true);
    expect(isFullDayShift(night)).toBe(false);
  });
  it('rótulo do turno', () => {
    expect(shiftTurnLabel(full)).toBe('24h');
    expect(shiftTurnLabel(night)).toBe('Noturno');
    expect(shiftTurnLabel(day)).toBe('Diurno');
  });
  it('horário com dia da semana quando é longo (L-03)', () => {
    expect(shiftTimeLabel(full)).toBe('ter 20h a qua 20h');
    expect(shiftTimeLabel(day)).toBe('07h–19h');
  });
});

describe('shiftWhenLabel', () => {
  it('curto vs 24h', async () => {
    const { shiftWhenLabel } = await import('./shiftTurn');
    expect(shiftWhenLabel(day)).toBe('ter, 08/12 · 07h–19h');
    expect(shiftWhenLabel(full)).toBe('24h · ter 20h a qua 20h');
  });
});
