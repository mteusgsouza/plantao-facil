'use client';

import type { ComponentProps } from 'react';
import { addMonths, isSameDay, startOfDay, startOfMonth } from 'date-fns';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { useMockStore } from '@/lib/mock/store';
import { groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import type { PreviewResult } from './computePreview';
import { summarizeDoubles } from './doubleSummary';
import { AllClearNotice, BlockingAlert, DoubleSummary, SoftWarnings } from './PreviewAlerts';

export interface SchedulePreviewProps extends ComponentProps<'div'> {
  preview: PreviewResult;
  now: Date;
}

export function SchedulePreview({ preview, now, className, ...props }: SchedulePreviewProps) {
  const { state } = useMockStore();
  const months = [startOfMonth(now), startOfMonth(addMonths(now, 1))];
  const renderDay = (date: Date) => {
    const todays = preview.shifts.filter((s) => isSameDay(new Date(s.startsAt), date));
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
    const todays = preview.shifts.filter((sh) => isSameDay(new Date(sh.startsAt), date));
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
      <div className="grid gap-6 lg:grid-cols-2">
        {months.map((m) => (
          <MonthGrid
            key={m.toISOString()}
            defaultMonth={m}
            today={startOfDay(now)}
            renderDay={renderDay}
            getDayMarks={getDayMarks}
            cellClassName="min-h-[3.5rem]"
          />
        ))}
      </div>
      {preview.blocking.length > 0 ? <BlockingAlert blocking={preview.blocking} /> : null}
      {preview.blocking.length === 0 && soft.length === 0 && crossDoubles.length === 0 ? <AllClearNotice /> : null}
      {soft.length > 0 ? <SoftWarnings items={soft} /> : null}
      <DoubleSummary items={crossDoubles} />
    </div>
  );
}
