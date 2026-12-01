'use client';

import { parseISO } from 'date-fns';
import type { ComponentProps } from 'react';
import { pendingSwapsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { cn } from '@/lib/utils';
import { ExtraInviteRow } from './ExtraInviteRow';
import { SwapRequestRow } from './SwapRequestRow';

/** Pedidos de troca recebidos e convites de extra ainda abertos (com vaga e no futuro) do usuário atual. */
function usePendingActions() {
  const { state, now, currentUserId } = useMockStore();
  const swaps = pendingSwapsForUser(state, currentUserId);
  const extras = state.extras.flatMap((ex) => {
    const mine = ex.invites.find((i) => i.userId === currentUserId);
    if (!mine || mine.status !== 'pending' || parseISO(ex.startsAt) <= now) return [];
    const taken = ex.invites.filter((i) => i.status === 'accepted').length;
    return taken >= ex.slots ? [] : [{ ex, left: ex.slots - taken }];
  });
  return { swaps, extras, total: swaps.length + extras.length };
}

export interface PendingActionsProps extends ComponentProps<'section'> {
  classNames?: Partial<Record<'root' | 'header' | 'list', string>>;
}

/** Bloco único "Para você responder": trocas e extras com o mesmo peso, numa lista só. */
export function PendingActions({ className, classNames, ...props }: PendingActionsProps) {
  const { swaps, extras, total } = usePendingActions();
  if (!total) return null;
  return (
    <section
      data-slot="pending-actions"
      aria-labelledby="pending-actions-title"
      {...props}
      className={cn('space-y-2', classNames?.root, className)}
    >
      <h2
        id="pending-actions-title"
        data-slot="pending-actions-header"
        className={cn('flex items-center gap-2 text-sm font-semibold', classNames?.header)}
      >
        Para você responder
        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-xs text-on-solid num">
          {total}
        </span>
      </h2>
      <ul
        data-slot="pending-actions-list"
        className={cn('divide-y overflow-hidden rounded-2xl border bg-card', classNames?.list)}
      >
        {swaps.map((s) => (
          <SwapRequestRow key={s.id} swap={s} />
        ))}
        {extras.map(({ ex, left }) => (
          <ExtraInviteRow key={ex.id} ex={ex} left={left} />
        ))}
      </ul>
    </section>
  );
}
