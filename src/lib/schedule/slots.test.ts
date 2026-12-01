import { describe, expect, it } from 'vitest';
import { groups } from '../mock/seed';
import { formatSlot, parseSlotDate, sameSlot, shiftRange, slotDateKey, slotKey } from './slots';

const uti = groups[0]!;

describe('schedule/slots', () => {
  it('shiftRange: diurno 07–19 e noturno 19–07 do dia seguinte', () => {
    const d = shiftRange(uti, '2026-12-08', 'day')!;
    expect([d.start.getHours(), d.end.getHours(), d.end.getDate()]).toEqual([7, 19, 8]);
    const n = shiftRange(uti, '2026-12-08', 'night')!;
    expect([n.start.getHours(), n.end.getHours(), n.end.getDate()]).toEqual([19, 7, 9]);
    expect(shiftRange(uti, 'xx', 'day')).toBeNull();
  });
  it('chaves e comparação de slots', () => {
    expect(slotKey({ date: '2026-12-08', period: 'day' })).toBe('2026-12-08_day');
    expect(sameSlot({ date: 'a', period: 'day' }, { date: 'a', period: 'day' })).toBe(true);
    expect(sameSlot({ date: 'a', period: 'day' }, { date: 'a', period: 'night' })).toBe(false);
    expect(slotDateKey(new Date(2026, 11, 8))).toBe('2026-12-08');
    expect(parseSlotDate('nada')).toBeNull();
  });
  it('formatSlot', () => {
    expect(formatSlot({ date: '2026-12-03', period: 'day' })).toBe('qui, 03/12 · Diurno');
    expect(formatSlot({ date: 'xx', period: 'night' })).toBe('xx · Noturno');
  });
});
