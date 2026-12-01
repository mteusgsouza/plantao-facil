'use client';

import Link from 'next/link';
import { Moon, Repeat, Sun } from 'lucide-react';
import type { ReactNode } from 'react';
import { ShiftStatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { formatDayShort, formatRange, firstName, periodLabel } from '@/lib/format';
import { groupById, userById } from '@/lib/mock/selectors';
import { doubleFor } from '@/lib/schedule/doubles';
import { DoubleBadge, useMyDoubles } from './DoubleInfo';
import { useMockStore } from '@/lib/mock/store';
import type { Shift } from '@/lib/types';
import { PERIOD_TONE, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

interface ShiftCardProps {
  shift: Shift;
  /** Mostra o nome do grupo (útil quando o usuário está em vários). Padrão: true. */
  showGroup?: boolean;
  /** Mostra avatares dos colegas escalados no mesmo turno/grupo. */
  showCoworkers?: boolean;
  /** Link ao clicar (ex.: `/plantao/${shift.id}`). */
  href?: string;
  /** Slot de ações no rodapé do cartão (botões etc.). */
  footer?: ReactNode;
  className?: string;
}

/** Cartão de plantão: data, horário, grupo, status, "trocado com X" e colegas opcionais. */
export function ShiftCard({ shift, showGroup = true, showCoworkers = false, href, footer, className }: ShiftCardProps) {
  const { state, currentUserId } = useMockStore();
  const group = groupById(state, shift.groupId);
  const myDoubles = useMyDoubles();
  const dbl = shift.assignedUserId === currentUserId ? doubleFor(shift.id, myDoubles) : undefined;
  const Icon = shift.period === 'day' ? Sun : Moon;
  const swapped = shift.originalUserId !== shift.assignedUserId;
  let swapText: string | null = null;
  if (swapped) {
    const orig = userById(state, shift.originalUserId);
    const assigned = userById(state, shift.assignedUserId);
    if (shift.assignedUserId === currentUserId) swapText = `Trocado com ${firstName(orig?.name ?? '?')}`;
    else if (shift.originalUserId === currentUserId) swapText = `Trocado com ${firstName(assigned?.name ?? '?')}`;
    else swapText = `Original: ${firstName(orig?.name ?? '?')}`;
  }
  const coworkers = showCoworkers
    ? state.shifts
        .filter((s) => s.id !== shift.id && s.groupId === shift.groupId && s.period === shift.period && s.startsAt === shift.startsAt && ['scheduled', 'swapped'].includes(s.status))
        .map((s) => userById(state, s.assignedUserId))
    : [];

  const body = (
    <div className={cn('flex gap-3 rounded-xl border bg-card p-3 text-card-foreground', href && 'transition-colors hover:bg-muted/50', className)}>
      <div className={cn('flex size-11 shrink-0 items-center justify-center rounded-lg border', TONES[PERIOD_TONE[shift.period]].soft)}>
        <Icon className="size-5" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium">{formatDayShort(shift.startsAt)}</span>
          <span className="text-sm num text-muted-foreground">{formatRange(shift.startsAt, shift.endsAt)}</span>
          <ShiftStatusBadge status={shift.status} kind={shift.kind} />
          {dbl ? <DoubleBadge hours={dbl.hours} /> : null}
        </div>
        <div className="mt-0.5 text-sm text-muted-foreground">
          {periodLabel(shift.period)}
          {showGroup && group ? ` · ${group.name}` : ''}
        </div>
        {swapText ? (
          <div className={cn('mt-1 inline-flex items-center gap-1 text-xs font-medium', TONES.swapped.text)}>
            <Repeat className="size-3" aria-hidden /> {swapText}
          </div>
        ) : null}
        {coworkers.length ? (
          <div className="mt-2 flex items-center gap-1">
            {coworkers.slice(0, 6).map((u) => (
              <UserAvatar key={u?.id} user={u} size="sm" />
            ))}
            {coworkers.length > 6 ? <span className="text-xs text-muted-foreground">+{coworkers.length - 6}</span> : null}
          </div>
        ) : null}
        {footer ? <div className="mt-2">{footer}</div> : null}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {body}
    </Link>
  ) : (
    body
  );
}
