'use client';

import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatMonth } from '@/lib/format';
import { useMockStore } from '@/lib/mock/store';
import { cn } from '@/lib/utils';

/** Uma atividade do dia. */
export interface DayMark {
  key: string;
  /** Cor da barra (qualquer cor CSS). */
  color: string;
  label: string;
  /** Atividade apagada (ex.: plantão em folga aprovada). */
  muted?: boolean;
  /** Fundo e texto do dia na visão do ano (`MiniMonth`). */
  soft?: string;
  fg?: string;
}
type MonthGridPart =
  'root' | 'header' | 'title' | 'weekdays' | 'weekday' | 'grid' | 'cell' | 'dayNumber' | 'content' | 'marks' | 'mark';

export interface MonthGridProps extends Omit<ComponentProps<'div'>, 'children' | 'onSelect'> {
  /** Mês exibido (controlado). Se omitido, o componente guarda o próprio estado. */
  month?: Date;
  defaultMonth?: Date;
  onMonthChange?: (month: Date) => void;
  /** Dia selecionado (destaque). */
  selected?: Date;
  onSelectDay?: (date: Date) => void;
  /** Conteúdo dentro da célula do dia (chips, pontos, contagens...). Mantenha compacto. */
  renderDay?: (date: Date) => ReactNode;
  /** "Hoje" (padrão: dia do mock, 01/12/2026). */
  today?: Date;
  /** Altura mínima da célula. Padrão: min-h-[3.75rem]. Atalho para `classNames.cell`. */
  cellClassName?: string;
  /**
   * Marcas de atividade do dia: barra fina (3px) no rodapé da célula, dividida em segmentos iguais
   * (um por atividade). `color` é qualquer cor CSS (ex.: 'var(--grp-teal)').
   */
  getDayMarks?: (date: Date) => DayMark[];
  /**
   * Atributos `data-*` extras por dia (ex.: `{ 'data-vacation': 'start' }`), para estilizar a célula por estado.
   * A grade já pinta `data-vacation` (fundo leve do tom Férias + filete no topo).
   */
  getDayData?: (date: Date) => Record<`data-${string}`, string | undefined> | undefined;
  /** Estilo por parte. Estados nas células: `data-today`, `data-selected`, `data-outside`, `data-vacation`. */
  classNames?: Partial<Record<MonthGridPart, string>>;
}

const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

interface DayCellProps {
  date: Date;
  state: { outside: boolean; today: boolean; selected: boolean };
  onSelect?: (date: Date) => void;
  content?: ReactNode;
  marks: DayMark[];
  data?: Record<`data-${string}`, string | undefined>;
  classNames?: MonthGridProps['classNames'];
  cellClassName?: string;
}

function DayCell({ date, state, onSelect, content, marks, data, classNames, cellClassName }: DayCellProps) {
  return (
    <button
      type="button"
      data-slot="month-cell"
      data-today={state.today ? '' : undefined}
      data-selected={state.selected ? '' : undefined}
      data-outside={state.outside ? '' : undefined}
      {...data}
      onClick={() => onSelect?.(date)}
      aria-label={format(date, "d 'de' MMMM", { locale: ptBR })}
      aria-pressed={state.selected}
      className={cn(
        'relative flex min-h-[3.75rem] flex-col items-stretch gap-0.5 p-1 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring',
        // Férias: fundo leve do tom + filete no topo; dias seguidos formam uma faixa contínua na semana.
        'data-[vacation]:bg-vacation-soft/40 data-[vacation]:before:absolute data-[vacation]:before:inset-x-0 data-[vacation]:before:top-0 data-[vacation]:before:h-[3px] data-[vacation]:before:bg-vacation/70',
        'data-[outside]:opacity-40 data-[selected]:bg-accent',
        // Hoje: a célula inteira ganha um contorno quadrado (acompanha a grade), sem destacar o número.
        'data-[today]:z-[1] data-[today]:ring-2 data-[today]:ring-foreground/85 data-[today]:ring-inset',
        classNames?.cell,
        cellClassName,
      )}
    >
      <span
        data-slot="month-day-number"
        className={cn(
          'flex size-5 items-center justify-center self-start rounded-full text-xs num',
          state.today && 'font-bold text-foreground',
          classNames?.dayNumber,
        )}
      >
        {format(date, 'd')}
      </span>
      {content ? (
        <div
          data-slot="month-day-content"
          className={cn('flex min-w-0 flex-1 flex-col gap-0.5 pb-1', classNames?.content)}
        >
          {content}
        </div>
      ) : null}
      {marks.length ? (
        <span
          data-slot="month-day-marks"
          role="img"
          aria-label={marks
            .map((m) => m.label)
            .filter(Boolean)
            .join(', ')}
          className={cn('pointer-events-none absolute inset-x-1 bottom-1 flex h-[3px] gap-0.5', classNames?.marks)}
        >
          {marks.map((m) => (
            <span
              key={m.key}
              data-slot="month-day-mark"
              data-muted={m.muted ? '' : undefined}
              className={cn('h-full min-w-0 flex-1 rounded-[1px] data-[muted]:opacity-30', classNames?.mark)}
              style={{ backgroundColor: m.color }}
            />
          ))}
        </span>
      ) : null}
    </button>
  );
}

/** Grade mensal seg–dom, mobile-first. As setas trocam o mês. */
export function MonthGrid({
  month,
  defaultMonth,
  onMonthChange,
  selected,
  onSelectDay,
  renderDay,
  today: todayProp,
  className,
  classNames,
  cellClassName,
  getDayMarks,
  getDayData,
  ...props
}: MonthGridProps) {
  const { now } = useMockStore();
  const today = todayProp ?? now;
  const [inner, setInner] = useState(() => startOfMonth(defaultMonth ?? today));
  const current = startOfMonth(month ?? inner);
  const go = (delta: number) => {
    const next = addMonths(current, delta);
    if (month === undefined) setInner(next);
    onMonthChange?.(next);
  };
  const days = eachDayOfInterval({
    start: startOfWeek(current, { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(current), { weekStartsOn: 1 }),
  });

  return (
    <div data-slot="month-grid" {...props} className={cn('w-full', classNames?.root, className)}>
      <div data-slot="month-header" className={cn('mb-2 flex items-center justify-between', classNames?.header)}>
        <Button variant="ghost" size="icon" aria-label="Mês anterior" onClick={() => go(-1)}>
          <ChevronLeft />
        </Button>
        <h2
          data-slot="month-title"
          className={cn('font-display text-base font-semibold capitalize', classNames?.title)}
        >
          {formatMonth(current)}
        </h2>
        <Button variant="ghost" size="icon" aria-label="Próximo mês" onClick={() => go(1)}>
          <ChevronRight />
        </Button>
      </div>
      <div
        data-slot="month-weekdays"
        className={cn(
          'grid grid-cols-7 border-b pb-1 text-center text-[11px] font-medium text-muted-foreground uppercase',
          classNames?.weekdays,
        )}
      >
        {WEEKDAYS.map((d) => (
          <div key={d} data-slot="month-weekday" className={classNames?.weekday}>
            {d}
          </div>
        ))}
      </div>
      <div
        data-slot="month-days"
        className={cn('grid grid-cols-7 gap-px bg-border/60 [&>*]:bg-background', classNames?.grid)}
      >
        {days.map((date) => (
          <DayCell
            key={date.toISOString()}
            date={date}
            state={{
              outside: !isSameMonth(date, current),
              today: isSameDay(date, today),
              selected: !!selected && isSameDay(date, selected),
            }}
            onSelect={onSelectDay}
            content={renderDay?.(date)}
            marks={getDayMarks?.(date) ?? []}
            data={getDayData?.(date)}
            classNames={classNames}
            cellClassName={cellClassName}
          />
        ))}
      </div>
    </div>
  );
}
