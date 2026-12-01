import { describe, expect, it } from 'vitest';
import type { Shift } from '@/lib/types';
import type { PreviewDouble } from './computePreview';
import { doubleCardNote, doubleDayLabel, doubleSummaryText, summarizeDoubles } from './doubleSummary';

const d = (
  day: number,
  otherGroup = 'UTI Adulto',
  otherPeriod: 'day' | 'night' = 'day',
  hours = 24,
): PreviewDouble => ({
  shift: { id: `s${day}`, startsAt: new Date(2026, 11, day, 19).toISOString() } as Shift,
  hours,
  otherGroup,
  otherPeriod,
});

describe('doubleSummary', () => {
  it('agrupa por grupo/turno/horas, mais frequente primeiro, dias em ordem', () => {
    const items = summarizeDoubles([d(9), d(3), d(5, 'Clínica', 'night'), d(7)]);
    expect(items.map((i) => [i.otherGroup, i.doubles.length])).toEqual([
      ['UTI Adulto', 3],
      ['Clínica', 1],
    ]);
    expect(items[0]!.doubles.map((x) => x.shift.id)).toEqual(['s3', 's7', 's9']);
  });
  it('textos neutros', () => {
    const [i, j] = summarizeDoubles([d(3), d(5), d(6, 'Clínica', 'night')]);
    expect(doubleSummaryText(i!)).toBe('Em 2 dias você emenda com seu diurno no grupo UTI Adulto (24h seguidas)');
    expect(doubleSummaryText(j!)).toContain('Em 1 dia você emenda com seu noturno');
    expect(doubleDayLabel(d(3))).toMatch(/^03\/12 \(/);
    expect(doubleCardNote([i!, j!])).toBe('emenda com UTI Adulto e Clínica em 3 dias');
    expect(doubleCardNote([j!])).toBe('emenda com Clínica em 1 dia');
    expect(doubleCardNote([])).toBeNull();
  });
});
