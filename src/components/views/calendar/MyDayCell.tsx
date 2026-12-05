'use client';

import { useMyDoubles } from '@/components/shift/DoubleInfo';
import { ShiftChip, ShiftPairChip } from '@/components/shift/ShiftChip';
import { markFor } from '@/components/shift/shiftMarks';
import { useMockStore } from '@/lib/mock/store';
import { doubleFor, doubleHoursLabel } from '@/lib/schedule/doubles';
import type { Shift } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

/** Horas contínuas se o diurno e o noturno do dia formam uma emenda entre si. */
function pairDoubleHours(day: Shift, night: Shift, doubles: ReturnType<typeof useMyDoubles>) {
  const d = doubleFor(day.id, doubles);
  return d && (d.first.id === night.id || d.second.id === night.id) ? d.hours : undefined;
}

const isActive = (s: Shift) => s.status === 'scheduled' || s.status === 'swapped';

/** Mini-marca (folga, falta, troca...) no canto do chip, para o plantão que não está ativo; não ocupa largura. */
function OtherMark({ shifts }: { shifts: Shift[] }) {
  const found = shifts.map((s) => ({ s, mark: markFor(s.status, s.kind) })).find((x) => x.mark);
  if (!found?.mark) return null;
  const { Icon, tone } = found.mark;
  return (
    <span
      data-slot="cell-other-mark"
      data-status={found.s.status}
      className={cn(
        'absolute -top-1 -right-1 flex size-[11px] items-center justify-center rounded-full ring-1 ring-background',
        TONES[tone].solid,
      )}
    >
      <Icon className="size-[7px]" strokeWidth={3.5} aria-hidden />
    </span>
  );
}

/** Chip de emenda ativa (diurno + noturno emendados): compacto, "24h". */
function DoubleChip({ day, night, hours }: { day: Shift; night: Shift; hours: number }) {
  const { state } = useMockStore();
  const color = (s: Shift) => state.groups.find((g) => g.id === s.groupId)?.color ?? 'teal';
  return (
    <ShiftPairChip
      doubleHours={hours}
      compactLabel={doubleHoursLabel(hours)}
      shifts={[day, night]}
      colorBy="group"
      groupColors={[color(day), color(night)]}
      className="w-fit"
    />
  );
}

/** Chip simples do plantão ativo (ou do primeiro) + mini-marca do outro do dia (folga/falta...) no canto. */
function SingleChip({ shifts, paired }: { shifts: Shift[]; paired: boolean }) {
  const { state } = useMockStore();
  const first = shifts.find(isActive) ?? shifts[0];
  if (!first) return null;
  const g = state.groups.find((x) => x.id === first.groupId);
  return (
    <span data-slot="cell-chip" className="relative inline-flex w-fit">
      <ShiftChip
        shift={first}
        label="cell"
        colorBy="group"
        groupColor={g?.color}
        defaultStart={first.period === 'day' ? g?.dayStart : g?.nightStart}
        className="w-fit"
      />
      <OtherMark shifts={paired ? shifts.filter((s) => s !== first) : []} />
    </span>
  );
}

/** Emenda ativa vira o chip "24h"; senão (folga/falta/cancelado no par) o chip simples do plantão ativo. */
function CellChips({ shifts }: { shifts: Shift[] }) {
  const doubles = useMyDoubles();
  const day = shifts.find((s) => s.period === 'day');
  const night = shifts.find((s) => s.period === 'night');
  const hours = day && night ? pairDoubleHours(day, night, doubles) : undefined;
  if (day && night && hours) return <DoubleChip day={day} night={night} hours={hours} />;
  return <SingleChip shifts={shifts} paired={!!day && !!night} />;
}

/** Chip apagado do plantão que a pessoa passou adiante (só quando ela não tem outro plantão no dia). */
function GivenChip({ shift }: { shift: Shift }) {
  const { state } = useMockStore();
  const g = state.groups.find((x) => x.id === shift.groupId);
  return (
    <ShiftChip
      shift={shift}
      label="cell"
      givenAway
      defaultStart={shift.period === 'day' ? g?.dayStart : g?.nightStart}
      className="w-fit"
    />
  );
}

/** Conteúdo de uma célula do mês no calendário pessoal: chip(s) + "+N". Emenda aparece como chip "24h". */
export function MyDayCell({
  shifts,
  given = [],
  className,
  ...props
}: { shifts: Shift[]; given?: Shift[] } & React.ComponentProps<'div'>) {
  const isPair = shifts.some((s) => s.period === 'day') && shifts.some((s) => s.period === 'night');
  const rest = isPair ? shifts.length - 2 : shifts.length - 1;

  return (
    <div data-slot="my-day-cell" {...props} className={cn('contents', className)}>
      <CellChips shifts={shifts} />
      {shifts.length === 0 && given[0] ? <GivenChip shift={given[0]} /> : null}
      {rest > 0 ? <span className="text-[10px] text-muted-foreground num">+{rest}</span> : null}
    </div>
  );
}
