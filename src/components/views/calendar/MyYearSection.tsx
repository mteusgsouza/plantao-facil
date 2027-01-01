'use client';

import { format } from 'date-fns';
import { useMemo } from 'react';
import { MiniMonth } from '@/components/calendar/MiniMonth';
import { MonthSwitcher } from '@/components/common/MonthSwitcher';
import { formatMonth } from '@/lib/format';
import { useMockStore } from '@/lib/mock/store';
import { vacationEdge, vacationOnDay } from '@/lib/personal/vacation';
import { yearOverview } from '@/lib/schedule/yearOverview';
import type { Shift } from '@/lib/types';
import { cn } from '@/lib/utils';
import { buildDayMarks, dayKey } from './myCalendarData';

export interface MyYearSectionProps extends Omit<React.ComponentProps<'section'>, 'children'> {
  /** Qualquer dia do ano mostrado. */
  year: Date;
  onYearChange: (d: Date) => void;
  /** Tocar num mês abre ele. */
  onOpenMonth: (month: Date) => void;
  shiftsByDay: Map<string, Shift[]>;
  /** Filtro de escala; ausente = todas. */
  groupId?: string;
}

const count = (n: number) => `${n} ${n === 1 ? 'plantão' : 'plantões'}`;

/** O ano inteiro da pessoa em 12 meses pequenos (C-12): plantões na cor da escala e férias. */
export function MyYearSection({
  year,
  onYearChange,
  onOpenMonth,
  shiftsByDay,
  groupId,
  className,
  ...props
}: MyYearSectionProps) {
  const { state, now, currentUserId } = useMockStore();
  const { months, total } = useMemo(
    () => yearOverview(state, currentUserId, { year, groupId, now }),
    [state, currentUserId, year, groupId, now],
  );
  const groupOf = (id: string) => state.groups.find((g) => g.id === id);
  const vacationData = (date: Date) => {
    const key = format(date, 'yyyy-MM-dd');
    const v = vacationOnDay(state.vacations, key);
    return v ? { 'data-vacation': vacationEdge(v, key) } : undefined;
  };
  return (
    <section data-slot="my-year-section" aria-label="Ano" {...props} className={cn('flex flex-col gap-3', className)}>
      <div>
        <MonthSwitcher unit="year" month={year} onChange={onYearChange} className="mb-0" />
        <p className="text-center text-sm text-muted-foreground num">{count(total)} no ano</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {months.map(({ month, shifts }) => (
          <MiniMonth
            key={month.toISOString()}
            month={month}
            today={now}
            note={count(shifts)}
            aria-label={`${formatMonth(month)}: ${count(shifts)}. Abrir o mês`}
            onClick={() => onOpenMonth(month)}
            getDayMarks={(date) => buildDayMarks(shiftsByDay.get(dayKey(date)) ?? [], false, groupOf)}
            getDayData={vacationData}
          />
        ))}
      </div>
    </section>
  );
}
