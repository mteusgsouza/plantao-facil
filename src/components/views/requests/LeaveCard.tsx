'use client';

import type { ComponentProps } from 'react';
import { toast } from 'sonner';
import { DecisionNote } from '@/components/common/DecisionNote';
import { RequestCard } from '@/components/common/RequestCard';
import { RequestStatusBadge } from '@/components/common/StatusBadge';
import { ShiftLine } from '@/components/shift/ShiftLine';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import { managersOfGroup } from '@/lib/mock/requestSelectors';
import { groupById, shiftById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { LeaveRequest } from '@/lib/types';
import { LEAVE_REASON_LABEL } from '@/lib/ui/requestLabels';

export interface LeaveCardProps extends Omit<ComponentProps<typeof RequestCard>, 'title' | 'status' | 'footer'> {
  leave: LeaveRequest;
}

/** Pedido de folga do membro: plantões, motivo, status, decisão e nota do gerente; cancelar se pendente. */
export function LeaveCard({ leave, ...props }: LeaveCardProps) {
  const { state, cancelLeave } = useMockStore();
  const group = groupById(state, leave.groupId);
  const shifts = leave.shiftIds.flatMap((id) => shiftById(state, id) ?? []);
  const managers = managersOfGroup(state, leave.groupId)
    .map((m) => m.name)
    .join(', ');
  const decider = leave.decidedBy ? userById(state, leave.decidedBy) : undefined;
  const pending = leave.status === 'pending';
  return (
    <RequestCard
      data-status={leave.status}
      title={`${shifts.length} ${shifts.length === 1 ? 'plantão' : 'plantões'} · ${group?.name ?? ''}`}
      subtitle={`${LEAVE_REASON_LABEL[leave.reason]} · pedido em ${formatDate(leave.createdAt)}`}
      status={<RequestStatusBadge status={leave.status} />}
      footer={
        pending ? (
          <Button
            variant="outline"
            className="h-11"
            onClick={() => void cancelLeave(leave.id).then((r) => !r.ok && toast.error(r.error))}
          >
            Cancelar pedido
          </Button>
        ) : undefined
      }
      {...props}
    >
      {shifts.map((s) => (
        <ShiftLine key={s.id} shift={s} />
      ))}
      {leave.note ? <p className="text-sm text-muted-foreground">“{leave.note}”</p> : null}
      {pending ? <p className="text-sm font-medium">Aguardando aprovação de {managers || 'gerente'}</p> : null}
      {leave.decidedAt ? (
        <DecisionNote
          verb={leave.status === 'rejected' ? 'Recusado' : 'Aprovado'}
          decidedBy={decider?.name}
          decidedAt={leave.decidedAt}
          note={leave.managerNote}
        />
      ) : null}
    </RequestCard>
  );
}
