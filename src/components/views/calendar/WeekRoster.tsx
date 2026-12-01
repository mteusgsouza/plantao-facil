'use client';

import Link from 'next/link';
import { format, isSameDay } from 'date-fns';
import { Moon, Plus, Repeat, Sun, UserPlus } from 'lucide-react';
import { LevelBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { buttonVariants } from '@/components/ui/button';
import { firstName, formatDayShort } from '@/lib/format';
import { shiftsForGroupDay, staffingForDay, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { Period, Shift } from '@/lib/types';
import { LEVEL_LABEL, PERIOD_TONE, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

function Person({ shift, manager }: { shift: Shift; manager: boolean }) {
  const { state, currentUserId } = useMockStore();
  const user = userById(state, shift.assignedUserId);
  const orig = shift.originalUserId !== shift.assignedUserId ? userById(state, shift.originalUserId) : undefined;
  const struck = shift.status === 'absent' || shift.status === 'medical_leave' || shift.status === 'cancelled';
  const mine = shift.assignedUserId === currentUserId;
  return (
    <li className="flex items-center gap-2">
      <UserAvatar user={user} size="sm" className={cn(struck && 'opacity-60')} />
      <div className="min-w-0 leading-tight">
        <Link
          href={`/plantao/${shift.id}`}
          className={cn('text-sm outline-none hover:underline focus-visible:underline', mine && 'font-semibold', struck && 'text-muted-foreground line-through')}
        >
          {firstName(user?.name ?? '?')}
          {mine ? ' (você)' : ''}
        </Link>
        {shift.status === 'absent' ? <span className={cn('ml-1.5 text-[11px] font-medium', TONES.absent.text)}>falta</span> : null}
        {shift.status === 'medical_leave' ? <span className={cn('ml-1.5 text-[11px] font-medium', TONES.medical.text)}>atestado</span> : null}
        {shift.kind === 'extra' ? (
          <span className={cn('ml-1.5 inline-flex items-center text-[11px] font-medium', TONES.extra.text)}>
            <Plus className="size-3" aria-hidden />extra
          </span>
        ) : null}
        {orig && shift.kind === 'regular' ? (
          <span className={cn('block text-[11px]', TONES.swapped.text)}>
            <Repeat className="mr-0.5 inline size-3" aria-hidden />
            no lugar de {firstName(orig.name)}
          </span>
        ) : null}
      </div>
      {manager ? null : null}
    </li>
  );
}

/** Um dia do grupo: duas linhas (Diurno/Noturno) com escalados e indicador de lotação. */
export function DayRoster({ groupId, date, manager, compact = false }: { groupId: string; date: Date; manager: boolean; compact?: boolean }) {
  const { state, now } = useMockStore();
  const shifts = shiftsForGroupDay(state, groupId, date).filter((s) => s.status !== 'cancelled');
  const staffing = staffingForDay(state, groupId, date);
  const iso = format(date, 'yyyy-MM-dd');
  const isToday = isSameDay(date, now);

  const row = (period: Period) => {
    const list = shifts.filter((s) => s.period === period);
    const slot = staffing[period];
    const Icon = period === 'day' ? Sun : Moon;
    const needsAction = slot.level !== 'ok';
    return (
      <div key={period} className="flex gap-3 py-2.5">
        <div className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg border', TONES[PERIOD_TONE[period]].soft)}>
          <Icon className="size-4" aria-hidden />
          <span className="sr-only">{period === 'day' ? 'Diurno' : 'Noturno'}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">{period === 'day' ? 'Diurno · 07h–19h' : 'Noturno · 19h–07h'}</span>
            {manager ? (
              <LevelBadge level={slot.level} className="num">
                {slot.count}/{slot.min} · {LEVEL_LABEL[slot.level]}
              </LevelBadge>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground num" title={`Lotação: ${LEVEL_LABEL[slot.level]}`}>
                <span className={cn('size-1.5 rounded-full', TONES[slot.level === 'ok' ? 'ok' : slot.level].dot)} aria-hidden />
                {slot.count}/{slot.min}
              </span>
            )}
          </div>
          {list.length ? (
            <ul className={cn('grid gap-x-4 gap-y-1.5', compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2')}>
              {list.map((s) => (
                <Person key={s.id} shift={s} manager={manager} />
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">Ninguém escalado</p>
          )}
          {manager && needsAction ? (
            <Link
              href={`/gerente/extra?date=${iso}&period=${period}`}
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-2 h-9')}
            >
              <UserPlus aria-hidden /> Convocar extra
            </Link>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <section className={cn('rounded-xl border bg-card px-3 py-2', isToday && 'ring-1 ring-primary')} aria-label={formatDayShort(date)}>
      <h3 className={cn('pt-1 text-sm font-semibold capitalize', isToday && 'text-primary')}>
        {isToday ? 'Hoje · ' : ''}
        {formatDayShort(date)}
      </h3>
      <div className="divide-y">{(['day', 'night'] as const).map(row)}</div>
    </section>
  );
}
