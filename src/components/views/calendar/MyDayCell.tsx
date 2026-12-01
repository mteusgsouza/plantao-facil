'use client';

import { useMyDoubles } from '@/components/shift/DoubleInfo';
import { ShiftChip, ShiftPairChip } from '@/components/shift/ShiftChip';
import { useMockStore } from '@/lib/mock/store';
import { doubleFor, doubleHoursLabel } from '@/lib/schedule/doubles';
import type { Shift } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Horas contínuas se o diurno e o noturno do dia formam uma dobra entre si. */
function pairDoubleHours(day: Shift, night: Shift, doubles: ReturnType<typeof useMyDoubles>) {
  const d = doubleFor(day.id, doubles);
  return d && (d.first.id === night.id || d.second.id === night.id) ? d.hours : undefined;
}

/** Chip de dia+noite (par) com horas de dobra, ou chip do primeiro plantão. */
function CellChips({ shifts }: { shifts: Shift[] }) {
  const { state } = useMockStore();
  const doubles = useMyDoubles();
  const groupOf = (id: string) => state.groups.find((g) => g.id === id);
  const day = shifts.find((s) => s.period === 'day');
  const night = shifts.find((s) => s.period === 'night');

  if (day && night) {
    const hours = pairDoubleHours(day, night, doubles);
    return (
      <ShiftPairChip
        doubleHours={hours}
        compactLabel={hours ? doubleHoursLabel(hours) : undefined}
        shifts={[day, night]}
        colorBy="group"
        groupColors={[groupOf(day.groupId)?.color ?? 'teal', groupOf(night.groupId)?.color ?? 'teal']}
        className="w-fit"
      />
    );
  }
  const first = shifts[0];
  if (!first) return null;
  const g = groupOf(first.groupId);
  return (
    <ShiftChip
      shift={first}
      label="cell"
      colorBy="group"
      groupColor={g?.color}
      defaultStart={first.period === 'day' ? g?.dayStart : g?.nightStart}
      className="w-fit"
    />
  );
}

/** Conteúdo de uma célula do mês no calendário pessoal: chip(s) + "+N". Dobra aparece como chip "24h". */
export function MyDayCell({ shifts, className, ...props }: { shifts: Shift[] } & React.ComponentProps<'div'>) {
  const isPair = shifts.some((s) => s.period === 'day') && shifts.some((s) => s.period === 'night');
  const rest = isPair ? shifts.length - 2 : shifts.length - 1;

  return (
    <div data-slot="my-day-cell" {...props} className={cn('contents', className)}>
      <CellChips shifts={shifts} />
      {rest > 0 ? <span className="text-[10px] text-muted-foreground num">+{rest}</span> : null}
    </div>
  );
}
