'use client';

import Link from 'next/link';
import { format } from 'date-fns';
import { Moon, Plus, Repeat, Sun, UserPlus } from 'lucide-react';
import { LevelBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { buttonVariants } from '@/components/ui/button';
import { firstName } from '@/lib/format';
import type { Period } from '@/lib/types';
import { LEVEL_LABEL, PERIOD_TONE, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import type { RosterSlot } from './groupData';

/** Props comuns de WeekGrid e WeekList. */
export type WeekRosterProps = {
  groupId: string;
  days: Date[];
  manager: boolean;
  onOpenDay: (d: Date) => void;
} & React.ComponentProps<'div'>;

export function PeriodIcon({ period, className, ...props }: { period: Period } & React.ComponentProps<'span'>) {
  const Icon = period === 'day' ? Sun : Moon;
  return (
    <span
      data-slot="period-icon"
      {...props}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-lg border',
        TONES[PERIOD_TONE[period]].soft,
        className,
      )}
    >
      <Icon className="size-4" aria-hidden />
      <span className="sr-only">{period === 'day' ? 'Diurno' : 'Noturno'}</span>
    </span>
  );
}

/** "3/3" com bolinha na cor da lotação (gerente: badge com nível). */
export function Count({
  slot,
  manager,
  className,
  ...props
}: {
  slot: RosterSlot['staffing'];
  manager: boolean;
  className?: string;
} & Omit<React.ComponentProps<'span'>, 'children' | 'slot'>) {
  if (manager) {
    return (
      <LevelBadge level={slot.level} className={cn('num', className)}>
        {slot.count}/{slot.min} · {LEVEL_LABEL[slot.level]}
      </LevelBadge>
    );
  }
  return (
    <span
      data-slot="roster-count"
      {...props}
      className={cn('inline-flex items-center gap-1 text-[11px] text-muted-foreground num', className)}
      title={`Lotação: ${LEVEL_LABEL[slot.level]}`}
    >
      <span className={cn('size-1.5 rounded-full', TONES[slot.level].dot)} aria-hidden />
      {slot.count}/{slot.min}
    </span>
  );
}

export function ExtraLink({
  date,
  period,
  compact,
  className,
}: {
  date: Date;
  period: Period;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      data-slot="extra-link"
      href={`/gerente/extra?date=${format(date, 'yyyy-MM-dd')}&period=${period}`}
      aria-label="Convocar extra"
      className={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        compact ? 'h-7 gap-1 px-1.5 text-[11px]' : 'h-9',
        className,
      )}
    >
      <UserPlus aria-hidden className={compact ? 'size-3' : undefined} /> {compact ? 'Extra' : 'Convocar extra'}
    </Link>
  );
}

/** Uma pessoa na fileira rolável (mobile). */
export function PersonChip({ person, className }: { person: RosterSlot['people'][number]; className?: string }) {
  return (
    <Link
      href={`/plantao/${person.shift.id}`}
      title={person.title}
      data-slot="person-chip"
      className={cn(
        'flex w-14 shrink-0 flex-col items-center gap-0.5 rounded-lg py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      <UserAvatar user={person.user} size="md" muted={person.absent} highlight={person.mine} />
      <span
        className={cn(
          'w-full truncate text-center text-[11px] leading-tight',
          person.mine && 'font-semibold',
          person.absent && 'text-muted-foreground line-through',
        )}
      >
        {firstName(person.user?.name ?? '?')}
      </span>
      {person.replaced ? (
        <span
          className={cn('flex w-full items-center justify-center gap-0.5 text-[10px] leading-none', TONES.swapped.text)}
        >
          <Repeat className="size-2.5 shrink-0" aria-hidden />
          <span className="truncate">{person.replaced}</span>
        </span>
      ) : person.shift.kind === 'extra' ? (
        <span className={cn('flex items-center text-[10px] leading-none', TONES.extra.text)}>
          <Plus className="size-2.5" aria-hidden />
          extra
        </span>
      ) : null}
    </Link>
  );
}
