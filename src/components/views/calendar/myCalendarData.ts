import { addDays, endOfDay, endOfMonth, endOfWeek, parseISO, startOfWeek } from 'date-fns';
import { useMemo } from 'react';
import { personalEventsForUser, shiftsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { givenAwayShifts, type GivenAway } from '@/lib/schedule/givenAway';
import type { PersonalEvent, Shift } from '@/lib/types';
import { groupColorVars, PERSONAL_COLOR } from '@/lib/ui/colors';

export type CalendarItem =
  { kind: 'shift'; shift: Shift } | { kind: 'given'; given: GivenAway } | { kind: 'event'; event: PersonalEvent };

export const dayKey = (d: Date | string) => {
  const x = typeof d === 'string' ? parseISO(d) : d;
  return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
};

function groupByDay<T>(items: T[], getDate: (it: T) => string) {
  const map = new Map<string, T[]>();
  for (const it of items) {
    const k = dayKey(getDate(it));
    map.set(k, [...(map.get(k) ?? []), it]);
  }
  return map;
}

/** Plantões e compromissos do mês visível (por dia) e itens da lista dos próximos 30 dias. */
export function useMyCalendarData(month: Date, groupFilter: string) {
  const { state, now, currentUserId } = useMockStore();
  const groupId = groupFilter === 'all' ? undefined : groupFilter;

  const { shiftsByDay, eventsByDay, givenByDay } = useMemo(() => {
    const from = startOfWeek(month, { weekStartsOn: 1 });
    const to = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    return {
      shiftsByDay: groupByDay(shiftsForUser(state, currentUserId, { from, to, groupId }), (s) => s.startsAt),
      eventsByDay: groupByDay(personalEventsForUser(state, currentUserId, from, to), (e) => e.startsAt),
      // Só exibição (C-10): plantões que a pessoa passou adiante.
      givenByDay: groupByDay(
        givenAwayShifts(state.shifts, currentUserId, { from, to, groupId }),
        (g) => g.shift.startsAt,
      ),
    };
  }, [state, currentUserId, month, groupId]);

  const listItems = useMemo<CalendarItem[]>(() => {
    const to = endOfDay(addDays(now, 30));
    const shifts = shiftsForUser(state, currentUserId, { from: now, to, groupId }).map<CalendarItem>((shift) => ({
      kind: 'shift',
      shift,
    }));
    const events = personalEventsForUser(state, currentUserId, now, to).map<CalendarItem>((event) => ({
      kind: 'event',
      event,
    }));
    const given = givenAwayShifts(state.shifts, currentUserId, { from: now, to, groupId }).map<CalendarItem>((g) => ({
      kind: 'given',
      given: g,
    }));
    return [...shifts, ...given, ...events];
  }, [state, currentUserId, now, groupId]);

  return { shiftsByDay, eventsByDay, givenByDay, listItems };
}

export interface DayMark {
  key: string;
  color: string;
  label: string;
  /** Apagada: plantão em folga aprovada. */
  muted?: boolean;
}

/** Um segmento por plantão (cor do grupo); o rótulo acessível vai no 1º segmento de cada grupo. */
export function buildDayMarks(
  shifts: Shift[],
  hasEvents: boolean,
  groupOf: (id: string) => { id: string; name: string; color: Parameters<typeof groupColorVars>[0] } | undefined,
): DayMark[] {
  const marks: DayMark[] = [];
  const seen = new Set<string>();
  const active = shifts.filter((s) => s.status !== 'cancelled');
  for (const s of active) {
    const g = groupOf(s.groupId);
    if (!g) continue;
    const n = active.filter((x) => x.groupId === g.id).length;
    const first = !seen.has(g.id);
    seen.add(g.id);
    marks.push({
      key: s.id,
      color: groupColorVars(g.color).strong,
      label: first ? `${n} ${n === 1 ? 'plantão' : 'plantões'} na ${g.name}` : '',
      muted: s.status === 'day_off',
    });
  }
  if (hasEvents) marks.push({ key: 'personal', color: PERSONAL_COLOR, label: 'Compromisso pessoal' });
  return marks;
}
