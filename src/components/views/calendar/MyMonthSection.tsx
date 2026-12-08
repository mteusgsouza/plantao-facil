'use client';

import { format } from 'date-fns';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { useMockStore } from '@/lib/mock/store';
import { vacationEdge, vacationOnDay } from '@/lib/personal/vacation';
import type { GivenAway } from '@/lib/schedule/givenAway';
import type { PersonalEvent, Shift } from '@/lib/types';
import { cn } from '@/lib/utils';
import { buildDayMarks, dayKey } from './myCalendarData';
import { MyDayCell } from './MyDayCell';

export interface MyMonthSectionProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  month: Date;
  onMonthChange: (m: Date) => void;
  selected: Date;
  onSelectDay: (d: Date) => void;
  shiftsByDay: Map<string, Shift[]>;
  eventsByDay: Map<string, PersonalEvent[]>;
  /** Plantões que a pessoa passou adiante (só exibição). */
  givenByDay?: Map<string, GivenAway[]>;
  /** Painel do dia ao lado da grade (desktop). */
  aside?: React.ReactNode;
}

/** Grade do mês do calendário pessoal (+ painel do dia no desktop). */
export function MyMonthSection({
  month,
  onMonthChange,
  selected,
  onSelectDay,
  shiftsByDay,
  eventsByDay,
  givenByDay,
  aside,
  className,
  ...props
}: MyMonthSectionProps) {
  const { state } = useMockStore();
  const groupOf = (id: string) => state.groups.find((g) => g.id === id);
  // Férias (P-09): todo dia do período ganha o fundo, tenha plantão ou não.
  const vacationData = (date: Date) => {
    // As férias guardam `yyyy-MM-dd`; `dayKey` é a chave interna dos mapas do calendário (outro formato).
    const key = format(date, 'yyyy-MM-dd');
    const v = vacationOnDay(state.vacations, key);
    return v ? { 'data-vacation': vacationEdge(v, key) } : undefined;
  };
  return (
    <div
      data-slot="my-month-section"
      {...props}
      className={cn('grid gap-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] md:items-start', className)}
    >
      <MonthGrid
        month={month}
        onMonthChange={onMonthChange}
        selected={selected}
        onSelectDay={onSelectDay}
        getDayData={vacationData}
        getDayMarks={(date) =>
          buildDayMarks(shiftsByDay.get(dayKey(date)) ?? [], !!eventsByDay.get(dayKey(date))?.length, groupOf)
        }
        renderDay={(date) => (
          <MyDayCell
            shifts={shiftsByDay.get(dayKey(date)) ?? []}
            given={(givenByDay?.get(dayKey(date)) ?? []).map((g) => g.shift)}
          />
        )}
      />
      {aside}
    </div>
  );
}
