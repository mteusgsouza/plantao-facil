import { describe, expect, it } from 'vitest';
import type { NotificationPrefs, Shift } from '../types';
import { computeEventSendAt, computeShiftReminder } from './computeSendAt';

const prefs: NotificationPrefs = {
  quietStart: '22:00',
  quietEnd: '07:00',
  dayShiftReminder: 'eve_20h',
  nightShiftReminder: 'same_day_15h',
  allowUrgent: true,
  postNightSilence: true,
  googleCalendarSync: false,
  googleFreeBusyImport: false,
};
// America/Sao_Paulo = UTC-3 (sem horário de verão)
const at = (iso: string) => new Date(`${iso}-03:00`);
const shift = (id: string, period: 'day' | 'night', start: string, end: string): Shift => ({
  id,
  groupId: 'g1',
  originalUserId: 'u1',
  assignedUserId: 'u1',
  startsAt: at(start).toISOString(),
  endsAt: at(end).toISOString(),
  period,
  kind: 'regular',
  status: 'scheduled',
});
const day = shift('d', 'day', '2026-12-02T07:00', '2026-12-02T19:00');
const night = shift('n', 'night', '2026-12-02T19:00', '2026-12-03T07:00');

describe('computeShiftReminder', () => {
  it('diurno: véspera às 20h', () => {
    expect(computeShiftReminder(day, prefs, [day])).toEqual(at('2026-12-01T20:00'));
  });
  it('diurno: véspera às 21h', () => {
    expect(computeShiftReminder(day, { ...prefs, dayShiftReminder: 'eve_21h' }, [day])).toEqual(at('2026-12-01T21:00'));
  });
  it('diurno 05h do dia cai no sono e vai para o início do sono (22h da véspera)', () => {
    expect(computeShiftReminder(day, { ...prefs, dayShiftReminder: 'same_day_05h' }, [day])).toEqual(
      at('2026-12-01T22:00'),
    );
  });
  it('noturno: mesmo dia às 15h', () => {
    expect(computeShiftReminder(night, prefs, [night])).toEqual(at('2026-12-02T15:00'));
  });
  it('off retorna null', () => {
    expect(computeShiftReminder(day, { ...prefs, dayShiftReminder: 'off' }, [day])).toBeNull();
    expect(computeShiftReminder(night, { ...prefs, nightShiftReminder: 'off' }, [night])).toBeNull();
  });
  it('noturno logo após outro noturno com 12h: vai para o FIM da janela pós-noturno (14h)', () => {
    const prev = shift('p', 'night', '2026-12-01T19:00', '2026-12-02T07:00');
    expect(computeShiftReminder(night, { ...prefs, nightShiftReminder: 'same_day_12h' }, [prev, night])).toEqual(
      at('2026-12-02T14:00'),
    );
  });
  it('sem silêncio pós-noturno mantém 12h', () => {
    const prev = shift('p', 'night', '2026-12-01T19:00', '2026-12-02T07:00');
    const p = { ...prefs, nightShiftReminder: 'same_day_12h' as const, postNightSilence: false };
    expect(computeShiftReminder(night, p, [prev, night])).toEqual(at('2026-12-02T12:00'));
  });
  it('não vai para o passado: usa now', () => {
    const now = at('2026-12-02T16:00');
    expect(computeShiftReminder(night, prefs, [night], { now })).toEqual(now);
  });
  it('nunca depois do início do plantão', () => {
    expect(computeShiftReminder(night, prefs, [night], { now: at('2026-12-02T20:00') })).toBeNull();
  });
});

describe('computeEventSendAt', () => {
  const p = { ...prefs, quietStart: '23:00', quietEnd: '06:00' };
  it('fora do silêncio: imediato', () => {
    const c = at('2026-12-01T10:00');
    expect(computeEventSendAt(c, p, [])).toEqual(c);
  });
  it('pedido de troca às 23h: 06h do dia seguinte', () => {
    expect(computeEventSendAt(at('2026-12-01T23:00:01'), p, [])).toEqual(at('2026-12-02T06:00'));
    expect(computeEventSendAt(at('2026-12-01T23:30'), p, [])).toEqual(at('2026-12-02T06:00'));
  });
  it('urgente: imediato mesmo no silêncio', () => {
    const c = at('2026-12-01T23:30');
    expect(computeEventSendAt(c, p, [], { urgent: true })).toEqual(c);
  });
  it('urgente com allowUrgent desligado respeita o silêncio', () => {
    expect(computeEventSendAt(at('2026-12-01T23:30'), { ...p, allowUrgent: false }, [], { urgent: true })).toEqual(
      at('2026-12-02T06:00'),
    );
  });
  it('após noturno: adia para 14h', () => {
    const prev = shift('p', 'night', '2026-12-01T19:00', '2026-12-02T07:00');
    expect(computeEventSendAt(at('2026-12-02T09:00'), p, [prev])).toEqual(at('2026-12-02T14:00'));
  });
});
