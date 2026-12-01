'use client';

import { useState, type ComponentProps } from 'react';
import { toast } from 'sonner';
import { SwapStatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { firstName } from '@/lib/format';
import { groupById, shiftById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { Shift, SwapRequest } from '@/lib/types';
import { cn } from '@/lib/utils';
import { AcceptSwapDialog } from './AcceptSwapDialog';
import { SwapShiftLine } from './SwapShiftLine';
import { shiftWhen } from './swap-utils';

export interface ReceivedSwapCardProps extends Omit<ComponentProps<'li'>, 'children'> {
  swap: SwapRequest;
}

function OfferedDates({
  name,
  shifts,
  value,
  onChange,
}: {
  name: string;
  shifts: Shift[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div>
      <div className="mb-1 text-sm font-medium">{name} se oferece para cobrir uma destas datas suas:</div>
      <RadioGroup value={value} onValueChange={(v) => onChange(String(v))}>
        {shifts.map((s) => (
          <label
            key={s.id}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border bg-background px-3 py-2 hover:bg-muted/50"
          >
            <RadioGroupItem value={s.id} />
            <span className="flex-1 text-sm font-medium num">{shiftWhen(s)}</span>
            <ShiftChip shift={s} label="icon" />
          </label>
        ))}
      </RadioGroup>
    </div>
  );
}

export function ReceivedSwapCard({ swap, className, ...props }: ReceivedSwapCardProps) {
  const { state, rejectSwap } = useMockStore();
  const requester = userById(state, swap.requesterId);
  const rs = shiftById(state, swap.requesterShiftId);
  const offeredShifts = swap.offeredShiftIds.map((id) => shiftById(state, id)).filter((s): s is Shift => !!s);
  const [choice, setChoice] = useState<string>('');
  const [open, setOpen] = useState(false);
  if (!rs) return null;
  const needsChoice = offeredShifts.length > 0;
  const chosen = offeredShifts.find((s) => s.id === choice);
  const name = firstName(requester?.name ?? 'A pessoa');

  return (
    <li data-slot="received-swap-card" {...props} className={cn('rounded-xl border bg-card p-3', className)}>
      <div className="flex items-center gap-3">
        <UserAvatar user={requester} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{requester?.name}</div>
          <div className="text-xs text-muted-foreground">pede que você cubra</div>
        </div>
        <SwapStatusBadge status={swap.status} />
      </div>
      <div className="mt-3 space-y-2">
        <SwapShiftLine shift={rs} label={groupById(state, rs.groupId)?.name} />
        {swap.message ? (
          <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm italic">&ldquo;{swap.message}&rdquo;</p>
        ) : null}
        {needsChoice ? (
          <OfferedDates name={name} shifts={offeredShifts} value={choice} onChange={setChoice} />
        ) : (
          <p className="text-sm text-muted-foreground">Sem contrapartida: só cobertura.</p>
        )}
      </div>
      <div className="mt-3 flex gap-2">
        <Button className="h-11 flex-1" disabled={needsChoice && !chosen} onClick={() => setOpen(true)}>
          Aceitar
        </Button>
        <Button
          variant="outline"
          className="h-11 flex-1"
          onClick={() => {
            rejectSwap(swap.id);
            toast('Pedido recusado');
          }}
        >
          Recusar
        </Button>
      </div>
      {needsChoice && !chosen ? (
        <p className="mt-1.5 text-xs text-muted-foreground">Escolha uma data para aceitar.</p>
      ) : null}
      <AcceptSwapDialog swap={swap} requesterShift={rs} chosen={chosen} open={open} onOpenChange={setOpen} />
    </li>
  );
}
