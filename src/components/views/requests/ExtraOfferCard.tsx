'use client';

import type { ComponentProps } from 'react';
import { ExtraSlotLine } from '@/components/common/ExtraSlotRow';
import { DecisionNote } from '@/components/common/DecisionNote';
import { RequestCard } from '@/components/common/RequestCard';
import { RequestStatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import { managersOfGroup, slotNeed } from '@/lib/mock/requestSelectors';
import { groupById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { sameSlot } from '@/lib/schedule/slots';
import type { ExtraOffer } from '@/lib/types';

export interface ExtraOfferCardProps extends Omit<ComponentProps<typeof RequestCard>, 'title' | 'status' | 'footer'> {
  offer: ExtraOffer;
}

/** Oferta de extra do membro: turnos oferecidos (com os aprovados em destaque), decisão e nota do gerente. */
export function ExtraOfferCard({ offer, ...props }: ExtraOfferCardProps) {
  const { state, cancelExtraOffer } = useMockStore();
  const group = groupById(state, offer.groupId);
  const pending = offer.status === 'pending';
  const managers = managersOfGroup(state, offer.groupId)
    .map((m) => m.name)
    .join(', ');
  const decider = offer.decidedBy ? userById(state, offer.decidedBy) : undefined;
  return (
    <RequestCard
      data-status={offer.status}
      title={`${offer.slots.length} ${offer.slots.length === 1 ? 'turno' : 'turnos'} · ${group?.name ?? ''}`}
      subtitle={`Oferta de extra em ${formatDate(offer.createdAt)}`}
      status={<RequestStatusBadge status={offer.status} />}
      footer={
        pending ? (
          <Button variant="outline" className="h-11" onClick={() => void cancelExtraOffer(offer.id)}>
            Cancelar oferta
          </Button>
        ) : undefined
      }
      {...props}
    >
      {offer.slots.map((slot) => (
        <ExtraSlotLine
          key={`${slot.date}_${slot.period}`}
          slot={slot}
          need={pending ? slotNeed(state, offer.groupId, slot) : undefined}
          approved={offer.approvedSlots?.some((a) => sameSlot(a, slot))}
        />
      ))}
      {offer.note ? <p className="text-sm text-muted-foreground">“{offer.note}”</p> : null}
      {pending ? <p className="text-sm font-medium">Aguardando aprovação de {managers || 'gerente'}</p> : null}
      {offer.decidedAt ? (
        <DecisionNote
          verb={offer.status === 'rejected' ? 'Recusado' : 'Decidido'}
          decidedBy={decider?.name}
          decidedAt={offer.decidedAt}
          note={offer.managerNote}
        />
      ) : null}
    </RequestCard>
  );
}
