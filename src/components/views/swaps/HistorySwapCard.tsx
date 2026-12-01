'use client';

import { ArrowRight } from 'lucide-react';
import type { ComponentProps } from 'react';
import { SwapStatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { dayLabel, firstName, formatDateTime, shiftWhen } from '@/lib/format';
import { shiftById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { swapKind } from '@/lib/schedule/transfers';
import type { SwapRequest } from '@/lib/types';
import { acceptedTitle, SWAP_KIND_LABEL } from '@/lib/ui/transferLabels';
import { cn } from '@/lib/utils';

export interface HistorySwapCardProps extends Omit<ComponentProps<'li'>, 'children'> {
  swap: SwapRequest;
}

export function HistorySwapCard({ swap, className, ...props }: HistorySwapCardProps) {
  const { state, currentUserId } = useMockStore();
  const kind = swapKind(swap);
  const mineReq = swap.requesterId === currentUserId;
  const other = userById(state, mineReq ? swap.targetId : swap.requesterId);
  const rs = shiftById(state, swap.requesterShiftId);
  const accepted = swap.acceptedShiftId ? shiftById(state, swap.acceptedShiftId) : undefined;
  return (
    <li
      data-slot="history-swap-card"
      data-status={swap.status}
      {...props}
      className={cn('rounded-xl border bg-card p-3', className)}
    >
      <div className="flex items-center gap-3">
        <UserAvatar user={other} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">
            {acceptedTitle(kind, swap.status, firstName(other?.name ?? '?')) ?? other?.name}
          </div>
          <div className="text-xs text-muted-foreground num">
            {kind === 'swap' ? '' : `${SWAP_KIND_LABEL[kind]} · `}
            {formatDateTime(swap.respondedAt ?? swap.createdAt)}
          </div>
        </div>
        <SwapStatusBadge status={swap.status} />
      </div>
      {rs ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="text-muted-foreground">
            {kind !== 'swap' ? 'Plantão' : mineReq ? 'Seu plantão' : 'Plantão dela(e)'}:
          </span>
          <span className="font-medium num">{shiftWhen(rs)}</span>
          {accepted ? (
            <>
              <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
              <span className="font-medium num">{dayLabel(accepted.startsAt)}</span>
            </>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
