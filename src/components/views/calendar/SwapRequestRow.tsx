'use client';

import Link from 'next/link';
import { ArrowLeftRight } from 'lucide-react';
import type { ComponentProps } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { firstName } from '@/lib/format';
import { shiftWhenLabel } from '@/lib/schedule/shiftTurn';
import { groupById, shiftById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { SwapRequest } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { COMPACT_ACTION, PendingActionRow } from './PendingActionRow';

export interface SwapRequestRowProps extends Omit<ComponentProps<'li'>, 'title'> {
  swap: SwapRequest;
}

/** Pedido de troca recebido. Responder exige escolher data e checar conflitos: abre a tela de pedidos. */
export function SwapRequestRow({ swap, ...props }: SwapRequestRowProps) {
  const { state } = useMockStore();
  const shift = shiftById(state, swap.requesterShiftId);
  if (!shift) return null;
  const name = firstName(userById(state, swap.requesterId)?.name ?? 'Um colega');
  return (
    <PendingActionRow
      data-kind="swap"
      tone={TONES.swapped.soft}
      icon={<ArrowLeftRight className="size-5" />}
      eyebrow="Pedido de troca"
      eyebrowClassName={TONES.swapped.text}
      title={`${name} pede que você cubra`}
      subtitle={
        <>
          <span className="num">{shiftWhenLabel(shift)}</span> · {groupById(state, shift.groupId)?.name}
        </>
      }
      actions={
        <Link href="/pedidos?tab=trocas" className={cn(buttonVariants(), COMPACT_ACTION)}>
          Responder
        </Link>
      }
      {...props}
    />
  );
}
