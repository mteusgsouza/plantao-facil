'use client';

import { useMemo, useState, type ComponentProps } from 'react';
import { isSameDay, startOfDay, startOfMonth } from 'date-fns';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { useMockStore } from '@/lib/mock/store';
import type { Group, SchedulePattern } from '@/lib/types';
import { groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { previewMonthShifts, type PreviewResult } from './computePreview';
import { summarizeDoubles } from './doubleSummary';
import { AllClearNotice, DoubleSummary, OverlapAlert, SoftWarnings } from './PreviewAlerts';

export interface SchedulePreviewProps extends ComponentProps<'div'> {
  preview: PreviewResult;
  group: Group;
  pattern: SchedulePattern;
  now: Date;
}

/** Como a escala fica no calendário, em qualquer mês, e os avisos de coincidência dos próximos dois meses. */
export function SchedulePreview({ preview, group, pattern, now, className, ...props }: SchedulePreviewProps) {
  const { state } = useMockStore();
  const [month, setMonth] = useState(() => startOfMonth(now));
  const shifts = useMemo(() => previewMonthShifts({ group, pattern, now }, month), [group, pattern, now, month]);
  const renderDay = (date: Date) => {
    const todays = shifts.filter((s) => isSameDay(new Date(s.startsAt), date));
    if (todays.length === 0) return null;
    return todays.map((s) => (
      <ShiftChip
        key={s.id}
        shift={s}
        label="cell"
        colorBy="group"
        groupColor={state.groups.find((g) => g.id === s.groupId)?.color}
        className="self-start"
      />
    ));
  };
  const getDayMarks = (date: Date) => {
    const todays = shifts.filter((sh) => isSameDay(new Date(sh.startsAt), date));
    const labelled = new Set<string>();
    return todays.flatMap((sh) => {
      const g = state.groups.find((x) => x.id === sh.groupId);
      if (!g) return [];
      const n = todays.filter((x) => x.groupId === g.id).length;
      const first = !labelled.has(g.id);
      labelled.add(g.id);
      return [
        {
          key: sh.id,
          color: groupColorVars(g.color).strong,
          label: first ? `${n} ${n === 1 ? 'plantão' : 'plantões'} na ${g.name}` : '',
        },
      ];
    });
  };
  const crossDoubles = summarizeDoubles(preview.crossDoubles);
  const soft = [...preview.conflicts.filter((c) => c.reason !== 'overlap'), ...preview.doubles].sort((x, y) =>
    x.shift.startsAt.localeCompare(y.shift.startsAt),
  );

  return (
    <div data-slot="schedule-preview" {...props} className={cn('space-y-4', className)}>
      <MonthGrid
        month={month}
        onMonthChange={setMonth}
        today={startOfDay(now)}
        renderDay={renderDay}
        getDayMarks={getDayMarks}
        cellClassName="min-h-[3.5rem]"
      />
      {preview.overlaps.length > 0 ? <OverlapAlert overlaps={preview.overlaps} blocked={preview.blocked} /> : null}
      {preview.overlaps.length === 0 && soft.length === 0 && crossDoubles.length === 0 ? <AllClearNotice /> : null}
      {soft.length > 0 ? <SoftWarnings items={soft} /> : null}
      <DoubleSummary items={crossDoubles} />
    </div>
  );
}
