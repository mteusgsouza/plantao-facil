'use client';

import { SegmentedControl } from '@/components/common/SegmentedControl';
import type { Group } from '@/lib/types';
import { groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export type CalendarView = 'month' | 'year' | 'list';

export interface CalendarToolbarProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  view: CalendarView;
  onViewChange: (v: CalendarView) => void;
  /** Escalas da pessoa; o filtro só aparece com duas ou mais. */
  groups: Group[];
  /** Id da escala ou `all`. */
  groupFilter: string;
  onFilterChange: (id: string) => void;
}

/** Topo do Meu calendário: visão (mês, ano ou lista) e filtro de escala. */
export function CalendarToolbar({
  view,
  onViewChange,
  groups,
  groupFilter,
  onFilterChange,
  className,
  ...props
}: CalendarToolbarProps) {
  return (
    <div
      data-slot="calendar-toolbar"
      {...props}
      className={cn('flex flex-wrap items-center justify-between gap-2', className)}
    >
      <SegmentedControl<CalendarView>
        label="Visão"
        value={view}
        onChange={onViewChange}
        options={[
          { value: 'month', label: 'Mês' },
          { value: 'year', label: 'Ano' },
          { value: 'list', label: 'Lista' },
        ]}
      />
      {groups.length > 1 ? (
        <SegmentedControl<string>
          label="Filtro de grupo"
          value={groupFilter}
          onChange={onFilterChange}
          options={[
            { value: 'all', label: 'Todos' },
            ...groups.map((g) => ({ value: g.id, label: g.name, dotColor: groupColorVars(g.color).strong })),
          ]}
        />
      ) : null}
    </div>
  );
}
