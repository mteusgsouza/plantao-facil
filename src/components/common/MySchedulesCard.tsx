'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useMockStore } from '@/lib/mock/store';
import { buildScheduleList, scheduleAnchor, type ScheduleListItem } from '@/lib/schedule/scheduleList';
import { MANY_SCHEDULES_NOTE } from '@/lib/schedule/addSchedule';
import { groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { AddScheduleButton } from './AddScheduleButton';

export interface ScheduleListRowProps extends Omit<ComponentProps<'li'>, 'children'> {
  item: ScheduleListItem;
  classNames?: Partial<Record<'root' | 'link' | 'name' | 'summary' | 'badge', string>>;
}

/** Uma escala da pessoa (de grupo ou pessoal) na central "Minhas escalas"; toca para editar em `/escala`. */
export function ScheduleListRow({ item, className, classNames, ...props }: ScheduleListRowProps) {
  return (
    <li
      data-slot="schedule-list-row"
      data-kind={item.kind}
      data-status={item.status}
      {...props}
      className={cn(classNames?.root, className)}
    >
      <Link
        href={`/escala#${scheduleAnchor(item.id)}`}
        className={cn('flex min-h-14 items-center gap-3 px-3 py-2.5 hover:bg-muted/60', classNames?.link)}
      >
        <span
          aria-hidden
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: groupColorVars(item.color).strong }}
        />
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-sm font-medium', classNames?.name)}>{item.name}</span>
          <span className={cn('block text-xs text-muted-foreground num', classNames?.summary)}>
            {item.summary}
            {item.changePending && item.status === 'active' ? ' · mudança aguardando aprovação' : ''}
          </span>
          {item.badge ? (
            <span className={cn('block text-xs text-muted-foreground', classNames?.badge)}>{item.badge}</span>
          ) : null}
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

/** "Minhas escalas" em Mais: todas as escalas da pessoa (grupos e pessoais) e o botão "Adicionar escala" (G-06). */
export function MySchedulesCard({ className, ...props }: ComponentProps<'section'>) {
  const { hydrated, state, currentUserId } = useMockStore();
  const items = hydrated ? buildScheduleList(state, currentUserId) : [];
  return (
    <section
      data-slot="my-schedules"
      aria-labelledby="my-schedules-title"
      {...props}
      className={cn('space-y-3 rounded-xl border bg-card p-3', className)}
    >
      <div className="space-y-1">
        <h2 id="my-schedules-title" className="text-sm font-medium">
          Minhas escalas
        </h2>
        <p className="text-xs text-muted-foreground">{MANY_SCHEDULES_NOTE}</p>
      </div>
      {items.length ? (
        <ul className="-mx-3 divide-y border-y">
          {items.map((item) => (
            <ScheduleListRow key={item.id} item={item} />
          ))}
        </ul>
      ) : hydrated ? (
        <p className="text-sm text-muted-foreground">Você ainda não tem nenhuma escala.</p>
      ) : null}
      <AddScheduleButton variant={items.length ? 'outline' : 'default'} className="w-full" />
    </section>
  );
}
