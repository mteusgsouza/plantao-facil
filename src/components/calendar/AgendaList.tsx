import { isSameDay, parseISO, startOfDay } from 'date-fns';
import type { ComponentProps, ReactNode } from 'react';
import { formatDayLong } from '@/lib/format';
import { useMockStore } from '@/lib/mock/store';
import { cn } from '@/lib/utils';

export interface AgendaListProps<T> extends Omit<ComponentProps<'div'>, 'children'> {
  items: T[];
  /** Data usada para agrupar o item por dia. */
  getDate: (item: T) => Date | string;
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  /** Exibido quando não há itens. */
  empty?: ReactNode;
  today?: Date;
  classNames?: Partial<Record<'root' | 'day' | 'heading' | 'list' | 'item', string>>;
}

const toDate = (x: Date | string) => (typeof x === 'string' ? parseISO(x) : x);

/** Agrupa por dia (início do dia), ordenado cronologicamente. */
function groupByDay<T>(items: T[], getDate: (item: T) => Date | string) {
  const sorted = [...items].sort((a, b) => toDate(getDate(a)).getTime() - toDate(getDate(b)).getTime());
  const groups: { day: Date; items: T[] }[] = [];
  for (const it of sorted) {
    const d = startOfDay(toDate(getDate(it)));
    const last = groups[groups.length - 1];
    if (last && isSameDay(last.day, d)) last.items.push(it);
    else groups.push({ day: d, items: [it] });
  }
  return groups;
}

/** Lista agrupada por dia (cabeçalho "terça-feira, 1 de dezembro" + itens), ordenada cronologicamente. */
export function AgendaList<T>({
  items,
  getDate,
  getKey,
  renderItem,
  empty,
  today: todayProp,
  className,
  classNames,
  ...props
}: AgendaListProps<T>) {
  const { now } = useMockStore();
  const today = todayProp ?? now;
  const groups = groupByDay(items, getDate);
  if (!groups.length) return empty ?? null;
  return (
    <div data-slot="agenda-list" {...props} className={cn('flex flex-col gap-4', classNames?.root, className)}>
      {groups.map((g) => {
        const isToday = isSameDay(g.day, today);
        return (
          <section
            key={g.day.toISOString()}
            data-slot="agenda-day"
            data-today={isToday ? '' : undefined}
            className={classNames?.day}
          >
            <h3
              data-slot="agenda-heading"
              className={cn(
                'mb-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase',
                isToday && 'text-primary',
                classNames?.heading,
              )}
            >
              {isToday ? 'Hoje · ' : ''}
              {formatDayLong(g.day)}
            </h3>
            <ul data-slot="agenda-items" className={cn('flex flex-col gap-2', classNames?.list)}>
              {g.items.map((it) => (
                <li key={getKey(it)} data-slot="agenda-item" className={classNames?.item}>
                  {renderItem(it)}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
