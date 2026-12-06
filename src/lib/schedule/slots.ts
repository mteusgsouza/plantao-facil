import { format, isValid, parse } from 'date-fns';
import { formatDayShort, hhmmToMinutes, periodLabel } from '../format';
import type { ExtraSlot, Group, Period } from '../types';

export interface ShiftRange {
  start: Date;
  end: Date;
}

/** `yyyy-MM-dd` -> Date local (meia-noite); null se inválida. */
export function parseSlotDate(dateStr: string): Date | null {
  const d = parse(dateStr, 'yyyy-MM-dd', new Date());
  return isValid(d) ? d : null;
}

export const slotDateKey = (d: Date) => format(d, 'yyyy-MM-dd');
export const slotKey = (s: ExtraSlot) => `${s.date}_${s.period}`;
export const sameSlot = (a: ExtraSlot, b: ExtraSlot) => a.date === b.date && a.period === b.period;

/** Início e fim do turno em `dateStr` (yyyy-MM-dd) conforme os horários do grupo. */
export function shiftRange(group: Group, dateStr: string, period: Period): ShiftRange | null {
  const base = parseSlotDate(dateStr);
  if (!base) return null;
  const d = hhmmToMinutes(group.dayStart);
  const n = hhmmToMinutes(group.nightStart);
  const dayLen = (((n - d) % 1440) + 1440) % 1440 || 720;
  const startMin = period === 'day' ? d : n;
  const lenMin = period === 'day' ? dayLen : 1440 - dayLen;
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 0, startMin);
  return { start, end: new Date(start.getTime() + lenMin * 60000) };
}

/** O turno do grupo nesse dia já começou (não dá mais para convocar extra nele)? */
export function slotStarted(group: Group, date: Date, period: Period, now: Date): boolean {
  const range = shiftRange(group, slotDateKey(date), period);
  return !range || range.start.getTime() <= now.getTime();
}

/** "qui, 03/12 · Diurno" (ou a própria string se a data for inválida). */
export function formatSlot(slot: ExtraSlot): string {
  const d = parseSlotDate(slot.date);
  return `${d ? formatDayShort(d) : slot.date} · ${periodLabel(slot.period)}`;
}
