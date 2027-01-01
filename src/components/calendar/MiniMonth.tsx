import { eachDayOfInterval, endOfMonth, format, getISODay, isSameDay, isSameMonth, startOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { DayMark } from './MonthGrid';

type MiniMonthPart = 'root' | 'header' | 'title' | 'note' | 'weekdays' | 'grid' | 'cell' | 'marks';

export interface MiniMonthProps extends Omit<ComponentProps<'button'>, 'children'> {
  month: Date;
  today: Date;
  /** Texto curto ao lado do nome do mês (ex.: "15 plantões"). */
  note?: ReactNode;
  /** Atividades do dia: pintam o fundo (`soft`/`fg` da primeira não apagada) e a barra do rodapé (C-03). */
  getDayMarks?: (date: Date) => DayMark[];
  /** Atributos `data-*` extras por dia, como no `MonthGrid` (ex.: `data-vacation`). */
  getDayData?: (date: Date) => Record<`data-${string}`, string | undefined> | undefined;
  classNames?: Partial<Record<MiniMonthPart, string>>;
}

const WEEKDAYS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

function MiniDay({ date, marks, className }: { date: Date; marks: DayMark[]; className?: string }) {
  const main = marks.find((m) => !m.muted && m.soft);
  return (
    <>
      <span
        data-slot="mini-month-day"
        data-filled={main ? '' : undefined}
        className={cn(
          'grid h-full place-items-center rounded-[3px] text-[10px] leading-none num data-[filled]:font-bold',
          className,
        )}
        style={main ? { backgroundColor: main.soft, color: main.fg } : undefined}
      >
        {date.getDate()}
      </span>
      {marks.length ? (
        <span className="absolute inset-x-0.5 bottom-0 flex h-[3px] gap-px">
          {marks.map((m) => (
            <span
              key={m.key}
              data-muted={m.muted ? '' : undefined}
              className="h-full min-w-0 flex-1 rounded-[1px] data-[muted]:opacity-30"
              style={{ backgroundColor: m.color }}
            />
          ))}
        </span>
      ) : null}
    </>
  );
}

/** Mês em miniatura (visão do ano). O mês inteiro é um botão: os dias são pequenos demais para tocar um a um. */
export function MiniMonth({
  month,
  today,
  note,
  getDayMarks,
  getDayData,
  className,
  classNames,
  ...props
}: MiniMonthProps) {
  const days = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) });
  return (
    <button
      type="button"
      data-slot="mini-month"
      data-current={isSameMonth(month, today) ? '' : undefined}
      {...props}
      className={cn(
        'group/mini flex min-w-0 flex-col gap-1.5 rounded-xl border bg-card p-2 text-left outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring data-[current]:border-foreground/50',
        classNames?.root,
        className,
      )}
    >
      <span
        data-slot="mini-month-header"
        className={cn('flex w-full items-baseline justify-between gap-1', classNames?.header)}
      >
        <span className={cn('font-display text-sm font-semibold capitalize', classNames?.title)}>
          {format(month, 'MMMM', { locale: ptBR })}
        </span>
        {note ? <span className={cn('text-[11px] text-muted-foreground num', classNames?.note)}>{note}</span> : null}
      </span>
      <span
        aria-hidden
        className={cn('grid w-full grid-cols-7 text-center text-[9px] text-muted-foreground', classNames?.weekdays)}
      >
        {WEEKDAYS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </span>
      <span aria-hidden className={cn('grid w-full grid-cols-7 gap-px', classNames?.grid)}>
        {days.map((date, i) => (
          <span
            key={date.getDate()}
            data-slot="mini-month-cell"
            data-today={isSameDay(date, today) ? '' : undefined}
            {...getDayData?.(date)}
            style={i === 0 ? { gridColumnStart: getISODay(date) } : undefined}
            className={cn(
              'relative h-6 rounded-[3px] data-[today]:z-[1] data-[today]:ring-2 data-[today]:ring-foreground/85 data-[vacation]:bg-vacation-soft',
              classNames?.cell,
            )}
          >
            <MiniDay date={date} marks={getDayMarks?.(date) ?? []} className={classNames?.marks} />
          </span>
        ))}
      </span>
    </button>
  );
}
