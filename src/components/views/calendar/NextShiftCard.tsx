'use client';

import Link from 'next/link';
import { addDays, differenceInCalendarDays, parseISO } from 'date-fns';
import { ChevronRight, Moon, Repeat, Sun } from 'lucide-react';
import { ShiftStatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { firstName, formatDayLong, formatHour, formatRange, periodLabel } from '@/lib/format';
import { groupById, pendingSwapsForUser, shiftsForUser, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { transferSummary } from '@/lib/schedule/transfers';
import type { Shift } from '@/lib/types';
import { PERIOD_TONE, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

function relativeWhen(shift: Shift, now: Date): string {
  const start = parseISO(shift.startsAt);
  const diff = differenceInCalendarDays(start, now);
  if (start <= now) return `em andamento · até ${formatHour(shift.endsAt)}`;
  if (diff === 0) return `hoje às ${formatHour(start)}`;
  if (diff === 1) return `amanhã às ${formatHour(start)}`;
  return `${formatDayLong(start)} · ${formatHour(start)}`;
}

/** Card grande "Próximo plantão" + aviso de troca pendente recebida. */
export function NextShiftCard({ className, ...props }: React.ComponentProps<'div'>) {
  const { state, now, currentUserId } = useMockStore();
  const next = shiftsForUser(state, currentUserId, { from: now, to: addDays(now, 90) }).find(
    (s) => ['scheduled', 'swapped'].includes(s.status) && parseISO(s.endsAt) > now,
  );
  const pending = pendingSwapsForUser(state, currentUserId).length;
  const group = next ? groupById(state, next.groupId) : undefined;
  const mates = next
    ? state.shifts
        .filter(
          (s) =>
            s.id !== next.id &&
            s.groupId === next.groupId &&
            s.startsAt === next.startsAt &&
            ['scheduled', 'swapped'].includes(s.status),
        )
        .map((s) => userById(state, s.assignedUserId))
    : [];
  const Icon = next?.period === 'night' ? Moon : Sun;
  const swappedText = next
    ? transferSummary(next, { nameOf: (id) => firstName(userById(state, id)?.name ?? '?'), viewerId: currentUserId })
    : null;

  return (
    <div data-slot="next-shift-card" {...props} className={cn('flex flex-col gap-2', className)}>
      {next ? (
        <Link
          href={`/plantao/${next.id}`}
          className={cn(
            'block rounded-2xl border p-4 transition-opacity outline-none hover:opacity-95 focus-visible:ring-2 focus-visible:ring-ring',
            TONES[PERIOD_TONE[next.period]].soft,
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold tracking-wide uppercase opacity-80">Próximo plantão</p>
            <ShiftStatusBadge status={next.status} kind={next.kind} />
          </div>
          <div className="mt-2 flex items-center gap-3">
            <Icon className="size-9 shrink-0" aria-hidden />
            <div className="min-w-0">
              <p className="font-display text-2xl leading-tight font-bold num">{relativeWhen(next, now)}</p>
              <p className="text-sm opacity-90">
                <span className="num">{formatRange(next.startsAt, next.endsAt)}</span> · {periodLabel(next.period)}
                {group ? ` · ${group.name}` : ''}
              </p>
            </div>
          </div>
          {swappedText ? (
            <p data-slot="next-shift-swap" className="mt-2 inline-flex items-center gap-1 text-xs font-medium">
              <Repeat className="size-3" aria-hidden /> {swappedText}
            </p>
          ) : null}
          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {mates.length ? (
                <>
                  <div className="flex -space-x-1.5">
                    {mates.slice(0, 5).map((u) => (
                      <UserAvatar key={u?.id} user={u} size="sm" className="ring-2 ring-background" />
                    ))}
                  </div>
                  <span className="truncate text-xs">
                    com{' '}
                    {mates
                      .slice(0, 2)
                      .map((u) => firstName(u?.name ?? '?'))
                      .join(', ')}
                    {mates.length > 2 ? ` +${mates.length - 2}` : ''}
                  </span>
                </>
              ) : (
                <span className="text-xs">Sem colegas escalados no turno</span>
              )}
            </div>
            <span className="inline-flex shrink-0 items-center text-sm font-medium">
              Detalhes <ChevronRight className="size-4" aria-hidden />
            </span>
          </div>
        </Link>
      ) : (
        <div className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
          Nenhum plantão futuro encontrado.
        </div>
      )}
      {pending > 0 ? (
        <Link
          href="/pedidos?tab=trocas"
          className={cn(
            'flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring',
            TONES.warn.soft,
          )}
        >
          <span className="inline-flex items-center gap-2">
            <Repeat className="size-4" aria-hidden />
            Você tem {pending} {pending === 1 ? 'pedido' : 'pedidos'} de troca
          </span>
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}
