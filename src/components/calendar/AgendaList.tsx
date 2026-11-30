import { isSameDay, parseISO, startOfDay } from 'date-fns';
import type { ReactNode } from 'react';
import { formatDayLong } from '@/lib/format';
import { MOCK_NOW } from '@/lib/mock/seed';
import { cn } from '@/lib/utils';

export interface AgendaListProps<T> {
  items: T[];
  /** Data usada para agrupar o item por dia. */
  getDate: (item: T) => Date | string;
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  /** Exibido quando não há itens. */
  empty?: ReactNode;
  today?: Date;
  className?: string;
}

/** Lista agrupada por dia (cabeçalho "terça-feira, 1 de dezembro" + itens), ordenada cronologicamente. */
export function AgendaList<T>({ items, getDate, getKey, renderItem, empty, today = MOCK_NOW, className }: AgendaListProps<T>) {
  const toD = (x: Date | string) => (typeof x === 'string' ? parseISO(x) : x);
  const sorted = [...items].sort((a, b) => toD(getDate(a)).getTime() - toD(getDate(b)).getTime());
  const groups: { day: Date; items: T[] }[] = [];
  for (const it of sorted) {
    const d = startOfDay(toD(getDate(it)));
    const last = groups[groups.length - 1];
    if (last && isSameDay(last.day, d)) last.items.push(it);
    else groups.push({ day: d, items: [it] });
  }
  if (!groups.length) return <>{empty ?? null}</>;
  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {groups.map((g) => (
        <section key={g.day.toISOString()}>
          <h3 className={cn('mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground', isSameDay(g.day, today) && 'text-primary')}>
            {isSameDay(g.day, today) ? 'Hoje · ' : ''}
            {formatDayLong(g.day)}
          </h3>
          <ul className="flex flex-col gap-2">
            {g.items.map((it) => (
              <li key={getKey(it)}>{renderItem(it)}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
