'use client';

import Link from 'next/link';
import { Moon, Repeat, Sun } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { ShiftStatusBadge, StatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { formatDayShort, formatRange, firstName, periodLabel } from '@/lib/format';
import { hasPendingLeave } from '@/lib/mock/requestSelectors';
import { groupById, userById } from '@/lib/mock/selectors';
import { doubleFor } from '@/lib/schedule/doubles';
import { DoubleBadge, useMyDoubles } from './DoubleInfo';
import { useMockStore } from '@/lib/mock/store';
import type { MockState, Shift } from '@/lib/types';
import { PERIOD_TONE, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface ShiftCardProps extends Omit<ComponentProps<'div'>, 'children'> {
  shift: Shift;
  /** Mostra o nome do grupo (útil quando o usuário está em vários). Padrão: true. */
  showGroup?: boolean;
  /** Mostra avatares dos colegas escalados no mesmo turno/grupo. */
  showCoworkers?: boolean;
  /** Link ao clicar (ex.: `/plantao/${shift.id}`). */
  href?: string;
  /** Slot de ações no rodapé do cartão (botões etc.). */
  footer?: ReactNode;
  /** `link` só existe quando há `href` (o `<a>` que envolve o cartão). */
  classNames?: Partial<Record<'root' | 'link' | 'icon' | 'header' | 'meta' | 'swap' | 'coworkers' | 'footer', string>>;
}

const WORKING = ['scheduled', 'swapped'];
const MAX_COWORKERS = 6;

/** "Trocado com Fulano" / "Original: Fulano"; null se o plantão não foi trocado. */
function swapLabel(state: MockState, shift: Shift, currentUserId: string): string | null {
  if (shift.originalUserId === shift.assignedUserId) return null;
  const orig = firstName(userById(state, shift.originalUserId)?.name ?? '?');
  if (shift.assignedUserId === currentUserId) return `Trocado com ${orig}`;
  if (shift.originalUserId === currentUserId)
    return `Trocado com ${firstName(userById(state, shift.assignedUserId)?.name ?? '?')}`;
  return `Original: ${orig}`;
}

/** Colegas escalados no mesmo grupo/turno/horário (exceto o próprio plantão). */
function coworkersOf(state: MockState, shift: Shift) {
  return state.shifts
    .filter(
      (s) =>
        s.id !== shift.id &&
        s.groupId === shift.groupId &&
        s.period === shift.period &&
        s.startsAt === shift.startsAt &&
        WORKING.includes(s.status),
    )
    .map((s) => userById(state, s.assignedUserId));
}

/** Dados derivados do store para o cartão (grupo, dobra, texto de troca, colegas). */
function useShiftCardData(shift: Shift, showCoworkers: boolean) {
  const { state, currentUserId } = useMockStore();
  const myDoubles = useMyDoubles();
  return {
    group: groupById(state, shift.groupId),
    dbl: shift.assignedUserId === currentUserId ? doubleFor(shift.id, myDoubles) : undefined,
    swapText: swapLabel(state, shift, currentUserId),
    leavePending: hasPendingLeave(state, shift.id),
    coworkers: showCoworkers ? coworkersOf(state, shift) : [],
  };
}

const NO_CLASSES: NonNullable<ShiftCardProps['classNames']> = {};

function SwapNote({ text, className }: { text: string; className?: string }) {
  return (
    <div
      data-slot="shift-card-swap"
      className={cn('mt-1 inline-flex items-center gap-1 text-xs font-medium', TONES.swapped.text, className)}
    >
      <Repeat className="size-3" aria-hidden /> {text}
    </div>
  );
}

function ShiftCardFlags({ dblHours, leavePending }: { dblHours?: number; leavePending: boolean }) {
  return (
    <>
      {leavePending ? <StatusBadge tone="warn">Folga pendente</StatusBadge> : null}
      {dblHours ? <DoubleBadge hours={dblHours} /> : null}
    </>
  );
}

function CoworkerRow({ users, className }: { users: ReturnType<typeof coworkersOf>; className?: string }) {
  return (
    <div data-slot="shift-card-coworkers" className={cn('mt-2 flex items-center gap-1', className)}>
      {users.slice(0, MAX_COWORKERS).map((u) => (
        <UserAvatar key={u?.id} user={u} size="sm" />
      ))}
      {users.length > MAX_COWORKERS ? (
        <span className="text-xs text-muted-foreground">+{users.length - MAX_COWORKERS}</span>
      ) : null}
    </div>
  );
}

/** Cartão de plantão: data, horário, grupo, status, "trocado com X" e colegas opcionais. */
export function ShiftCard({
  shift,
  showGroup = true,
  showCoworkers = false,
  href,
  footer,
  className,
  classNames = NO_CLASSES,
  ...props
}: ShiftCardProps) {
  const { group, dbl, swapText, leavePending, coworkers } = useShiftCardData(shift, showCoworkers);
  const Icon = shift.period === 'day' ? Sun : Moon;

  const body = (
    <div
      data-slot="shift-card"
      data-period={shift.period}
      data-status={shift.status}
      data-kind={shift.kind}
      data-interactive={href ? '' : undefined}
      {...props}
      className={cn(
        'flex gap-3 rounded-xl border bg-card p-3 text-card-foreground',
        href && 'transition-colors hover:bg-muted/50',
        classNames.root,
        className,
      )}
    >
      <div
        data-slot="shift-card-icon"
        className={cn(
          'flex size-11 shrink-0 items-center justify-center rounded-lg border',
          TONES[shift.status === 'day_off' ? 'off' : PERIOD_TONE[shift.period]].soft,
          classNames.icon,
        )}
      >
        <Icon className="size-5" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <div
          data-slot="shift-card-header"
          className={cn('flex flex-wrap items-center gap-x-2 gap-y-1', classNames.header)}
        >
          <span className="font-medium">{formatDayShort(shift.startsAt)}</span>
          <span className="text-sm text-muted-foreground num">{formatRange(shift.startsAt, shift.endsAt)}</span>
          <ShiftStatusBadge status={shift.status} kind={shift.kind} />
          <ShiftCardFlags dblHours={dbl?.hours} leavePending={leavePending} />
        </div>
        <div data-slot="shift-card-meta" className={cn('mt-0.5 text-sm text-muted-foreground', classNames.meta)}>
          {periodLabel(shift.period)}
          {showGroup && group ? ` · ${group.name}` : ''}
        </div>
        {swapText ? <SwapNote text={swapText} className={classNames.swap} /> : null}
        {coworkers.length ? <CoworkerRow users={coworkers} className={classNames.coworkers} /> : null}
        {footer ? (
          <div data-slot="shift-card-footer" className={cn('mt-2', classNames.footer)}>
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
  return href ? (
    <Link
      data-slot="shift-card-link"
      href={href}
      className={cn('block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring', classNames.link)}
    >
      {body}
    </Link>
  ) : (
    body
  );
}
