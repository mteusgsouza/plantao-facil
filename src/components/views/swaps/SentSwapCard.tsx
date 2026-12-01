'use client';

import type { ComponentProps } from 'react';
import { toast } from 'sonner';
import { SwapStatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/format';
import { shiftById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { Shift, SwapRequest } from '@/lib/types';
import { cn } from '@/lib/utils';
import { SwapShiftLine } from './SwapShiftLine';
import { dayLabel } from './swap-utils';

export interface SentSwapCardProps extends Omit<ComponentProps<'li'>, 'children'> {
  swap: SwapRequest;
}

export function SentSwapCard({ swap, className, ...props }: SentSwapCardProps) {
  const { state, cancelSwap } = useMockStore();
  const target = userById(state, swap.targetId);
  const rs = shiftById(state, swap.requesterShiftId);
  const offered = swap.offeredShiftIds.map((id) => shiftById(state, id)).filter((s): s is Shift => !!s);
  if (!rs) return null;
  return (
    <li data-slot="sent-swap-card" {...props} className={cn('rounded-xl border bg-card p-3', className)}>
      <div className="flex items-center gap-3">
        <UserAvatar user={target} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{target?.name}</div>
          <div className="text-xs text-muted-foreground">
            aguardando resposta · enviado {formatDateTime(swap.createdAt)}
          </div>
        </div>
        <SwapStatusBadge status={swap.status} />
      </div>
      <div className="mt-3 space-y-2">
        <SwapShiftLine shift={rs} label="seu plantão" />
        <p className="text-sm text-muted-foreground">
          {offered.length ? (
            <>
              Você oferece: <span className="num">{offered.map((s) => dayLabel(s.startsAt)).join(', ')}</span>
            </>
          ) : (
            'Sem contrapartida.'
          )}
        </p>
      </div>
      <Button
        variant="outline"
        className="mt-3 h-11 w-full"
        onClick={() => {
          cancelSwap(swap.id);
          toast('Pedido cancelado');
        }}
      >
        Cancelar pedido
      </Button>
    </li>
  );
}
