import { describe, expect, it } from 'vitest';
import {
  dayLabel,
  firstName,
  formatDate,
  formatDateTime,
  formatDayLong,
  formatDayShort,
  formatHour,
  formatMonth,
  formatRange,
  formatRelative,
  formatShiftWhen,
  formatSpan,
  hhmmToMinutes,
  initials,
  periodLabel,
  shiftWhen,
  slugify,
  weekdayAbbr,
} from './format';

const d = new Date(2026, 11, 2, 7, 0); // quarta, 02/12/2026 07:00

describe('format', () => {
  it('weekdayAbbr e formatDayShort', () => {
    expect(weekdayAbbr(d)).toBe('qua');
    expect(weekdayAbbr('2026-12-06T12:00:00')).toBe('dom');
    expect(formatDayShort(d)).toBe('qua, 02/12');
  });
  it('formatDayLong, formatDate, formatMonth', () => {
    expect(formatDayLong(d)).toBe('quarta-feira, 2 de dezembro');
    expect(formatDate(d)).toBe('02/12/2026');
    expect(formatMonth(d)).toBe('dezembro 2026');
  });
  it('formatHour com e sem minutos', () => {
    expect(formatHour(d)).toBe('07h');
    expect(formatHour(new Date(2026, 11, 2, 7, 30))).toBe('07h30');
  });
  it('formatRange e formatShiftWhen', () => {
    const end = new Date(2026, 11, 2, 19, 0);
    expect(formatRange(d, end)).toBe('07h–19h');
    expect(formatSpan(d, end)).toBe(`${weekdayAbbr(d)} 07h a ${weekdayAbbr(end)} 19h`);
    expect(formatShiftWhen(d, end)).toBe('qua, 02/12 · 07h–19h');
  });
  it('formatDateTime', () => {
    expect(formatDateTime(new Date(2026, 11, 1, 9, 0))).toBe('01/12 às 09:00');
  });
  it('formatRelative cobre todas as faixas', () => {
    const now = new Date(2026, 11, 10, 12, 0);
    expect(formatRelative(new Date(2026, 11, 10, 13, 0), now)).toBe('10/12 às 13:00');
    expect(formatRelative(new Date(2026, 11, 10, 11, 30), now)).toBe('agora há pouco');
    expect(formatRelative(new Date(2026, 11, 10, 9, 0), now)).toBe('há 3 h');
    expect(formatRelative(new Date(2026, 11, 9, 9, 0), now)).toBe('ontem');
    expect(formatRelative(new Date(2026, 11, 1, 9, 0), now)).toBe('01/12');
  });
  it('periodLabel, firstName, initials', () => {
    expect(periodLabel('day')).toBe('Diurno');
    expect(periodLabel('night')).toBe('Noturno');
    expect(firstName('Mateus Lima')).toBe('Mateus');
    expect(initials('mateus lima souza')).toBe('ML');
    expect(initials('  ana  ')).toBe('A');
    expect(initials('')).toBe('');
  });
  it('hhmmToMinutes', () => {
    expect(hhmmToMinutes('07:30')).toBe(450);
    expect(hhmmToMinutes('00:00')).toBe(0);
    expect(hhmmToMinutes('')).toBe(0);
  });
  it('dayLabel e shiftWhen', () => {
    expect(dayLabel('2026-12-03T10:00:00')).toBe('qui 03/12');
    expect(dayLabel(new Date(2026, 11, 2))).toBe('qua 02/12');
    expect(shiftWhen({ startsAt: '2026-12-03T19:00:00', endsAt: '2026-12-04T07:00:00' })).toBe('qui 03/12 19h–07h');
  });
  it('slugify', () => {
    expect(slugify('Pronto-Socorro Adulto')).toBe('pronto-socorro-adulto');
    expect(slugify('  UTI Neonatal (Açaí)! ')).toBe('uti-neonatal-acai');
  });
});
