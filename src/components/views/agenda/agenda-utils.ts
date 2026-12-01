import { format } from 'date-fns';
import { formatHour } from '@/lib/format';
import type { PersonalEvent } from '@/lib/types';

export function eventTime(e: PersonalEvent) {
  return e.allDay ? 'Dia inteiro' : `${formatHour(e.startsAt)}–${formatHour(e.endsAt)}`;
}

/** Intervalo [início, fim] do compromisso em edição, ou null se inválido. */
export function eventRange(input: { date: string; allDay: boolean; start: string; end: string }) {
  const { date, allDay, start, end } = input;
  if (!date) return null;
  const a = allDay ? new Date(`${date}T00:00:00`) : new Date(`${date}T${start}:00`);
  let b = allDay ? new Date(`${date}T23:59:00`) : new Date(`${date}T${end}:00`);
  if (!allDay && b <= a) b = new Date(b.getTime() + 24 * 3_600_000);
  return Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) ? null : { a, b };
}

/** Agrupa compromissos por dia (yyyy-MM-dd), preservando ordem. */
export function groupEventsByDay(events: PersonalEvent[]) {
  const days = new Map<string, PersonalEvent[]>();
  for (const e of events) {
    const k = format(new Date(e.startsAt), 'yyyy-MM-dd');
    days.set(k, [...(days.get(k) ?? []), e]);
  }
  return days;
}
