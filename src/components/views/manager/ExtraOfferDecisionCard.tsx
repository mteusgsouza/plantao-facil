'use client';

import { Check, X } from 'lucide-react';
import type { ComponentProps } from 'react';
import { DecisionNote } from '@/components/common/DecisionNote';
import { ExtraSlotLine, ExtraSlotRow } from '@/components/common/ExtraSlotRow';
import { RequestCard } from '@/components/common/RequestCard';
import { RequestStatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/format';
import { sameSlot, slotKey } from '@/lib/schedule/slots';
import type { ExtraOffer } from '@/lib/types';
import { DecisionDialog } from './DecisionDialog';
import { useOfferDecision } from './useOfferDecision';

export interface ExtraOfferDecisionCardProps extends Omit<
  ComponentProps<typeof RequestCard>,
  'title' | 'status' | 'footer'
> {
  offer: ExtraOffer;
}

/** Oferta de extra na visão do gerente: turnos com a necessidade de cada um, escolha dos que aprovar e Recusar. */
export function ExtraOfferDecisionCard({ offer, ...props }: ExtraOfferDecisionCardProps) {
  const { user, decider, info, marked, toggle, approve, rejectWith, reject, setReject } = useOfferDecision(offer);
  const pending = offer.status === 'pending';

  return (
    <RequestCard
      data-status={offer.status}
      media={<UserAvatar user={user} size="lg" />}
      title={user?.name ?? 'Membro'}
      subtitle={`Quer fazer extra · ${formatDateTime(offer.createdAt)}`}
      status={<RequestStatusBadge status={offer.status} />}
      footer={
        pending ? (
          <>
            <Button className="h-11 flex-1" disabled={marked.length === 0} onClick={() => void approve()}>
              <Check aria-hidden /> Aprovar selecionados{marked.length ? ` (${marked.length})` : ''}
            </Button>
            <Button variant="outline" className="h-11 flex-1" onClick={() => setReject(true)}>
              <X aria-hidden /> Recusar
            </Button>
          </>
        ) : undefined
      }
      {...props}
    >
      {offer.note ? <p className="text-sm text-muted-foreground">“{offer.note}”</p> : null}
      <div
        className="space-y-2"
        role={pending ? 'group' : undefined}
        aria-label={pending ? 'Turnos oferecidos' : undefined}
      >
        {info.map((i) =>
          pending ? (
            <ExtraSlotRow
              key={slotKey(i.slot)}
              slot={i.slot}
              need={i.need}
              double={i.double}
              disabled={!i.free}
              checked={marked.includes(slotKey(i.slot))}
              onCheckedChange={(on) => toggle(slotKey(i.slot), on)}
            />
          ) : (
            <ExtraSlotLine
              key={slotKey(i.slot)}
              slot={i.slot}
              approved={offer.approvedSlots?.some((a) => sameSlot(a, i.slot))}
            />
          ),
        )}
      </div>
      {pending && info.some((i) => !i.free) ? (
        <p className="text-xs text-muted-foreground">Turnos desabilitados: a pessoa já tem plantão nesse horário.</p>
      ) : null}
      {offer.decidedAt ? (
        <DecisionNote
          verb={offer.status === 'rejected' ? 'Recusado' : 'Decidido'}
          decidedBy={decider?.name}
          decidedAt={offer.decidedAt}
          note={offer.managerNote}
        />
      ) : null}
      <DecisionDialog
        open={reject}
        onOpenChange={setReject}
        title="Recusar oferta de extra"
        description={`${user?.name ?? 'O membro'} será avisado.`}
        confirmLabel="Recusar"
        destructive
        onConfirm={rejectWith}
      />
    </RequestCard>
  );
}
