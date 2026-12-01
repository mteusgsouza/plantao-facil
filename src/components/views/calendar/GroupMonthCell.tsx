'use client';

import { Moon, Sun } from 'lucide-react';
import { AvatarStack } from '@/components/common/AvatarStack';
import { StaffingDot } from '@/components/staffing/StaffingDot';
import { useDoubleShiftIds } from '@/components/shift/DoubleInfo';
import { useMockStore } from '@/lib/mock/store';
import { LEVEL_TONE, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { rosterForDay, stackUser } from './groupData';

type Level = 'ok' | 'warn' | 'critical';

/** Célula do mês da escala do grupo: contagem (mobile) ou fotos (desktop) por período. */
export function GroupMonthCell({
  groupId,
  date,
  manager,
  className,
  ...props
}: { groupId: string; date: Date; manager: boolean } & React.ComponentProps<'div'>) {
  const { state, currentUserId } = useMockStore();
  const doubleIds = useDoubleShiftIds(manager);
  const r = rosterForDay(state, groupId, date, { currentUserId, doubleIds });
  if (r.day.staffing.count === 0 && r.night.staffing.count === 0 && r.day.staffing.min === 0) return null;
  const lvl = (l: Level) => (manager ? TONES[LEVEL_TONE[l]].text : 'text-muted-foreground');
  const dot = (l: Level) => (manager && l !== 'ok' ? <StaffingDot level={l} /> : null);
  return (
    <div data-slot="group-month-cell" {...props} className={cn('contents', className)}>
      <div className="flex flex-col gap-0.5 md:hidden">
        {(['day', 'night'] as const).map((p) => (
          <span key={p} className={cn('inline-flex items-center gap-0.5 text-[11px] num', lvl(r[p].staffing.level))}>
            {r[p].staffing.count}
            {p === 'day' ? '☀' : '☾'} {dot(r[p].staffing.level)}
          </span>
        ))}
      </div>
      <div className="hidden flex-col gap-1 md:flex">
        {(['day', 'night'] as const).map((p) => {
          const Icon = p === 'day' ? Sun : Moon;
          return (
            <div key={p} className="flex items-center gap-1">
              <Icon className={cn('size-3 shrink-0', p === 'day' ? 'text-day-fg' : 'text-night-fg')} aria-hidden />
              <AvatarStack
                users={r[p].people.map(stackUser)}
                max={3}
                size="xs"
                highlightIds={[currentUserId]}
                mutedIds={r[p].people.filter((x) => x.absent).map((x) => x.user?.id ?? '')}
                flaggedIds={r[p].people.filter((x) => x.inDouble).map((x) => x.user?.id ?? '')}
              />
              {dot(r[p].staffing.level)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
