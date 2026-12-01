'use client';

import { Check, X } from 'lucide-react';
import type { ComponentProps } from 'react';
import { DecisionNote } from '@/components/common/DecisionNote';
import { RequestCard } from '@/components/common/RequestCard';
import { RequestStatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { ShiftLine } from '@/components/shift/ShiftLine';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/format';
import type { LeaveRequest } from '@/lib/types';
import type { LeaveImpact } from '@/lib/mock/requestSelectors';
import { LEAVE_REASON_LABEL } from '@/lib/ui/requestLabels';
import { DecisionDialog } from './DecisionDialog';
import { LeaveImpactLine } from './LeaveImpactLine';
import { useLeaveDecision } from './useLeaveDecision';

export interface LeaveDecisionCardProps extends Omit<
  ComponentProps<typeof RequestCard>,
  'title' | 'status' | 'footer'
> {
  leave: LeaveRequest;
}

/** Pedido de folga na visão do gerente: pessoa, plantões com impacto na lotação e Aprovar/Recusar (com nota). */
/** Pendente: impacto na lotação de cada turno. Aprovada: só os turnos ainda abaixo do mínimo (com o atalho de extra). */
function LeaveShifts({
  leave,
  impacts,
  groupName,
}: {
  leave: LeaveRequest;
  impacts: LeaveImpact[];
  groupName?: string;
}) {
  const pending = leave.status === 'pending';
  return impacts.map((i) =>
    pending || (leave.status === 'approved' && i.before.count < i.before.min) ? (
      <LeaveImpactLine key={i.shift.id} impact={i} groupName={groupName} showExtraLink={!pending} />
    ) : (
      <ShiftLine key={i.shift.id} shift={i.shift} />
    ),
  );
}

interface LeaveDecisionDialogProps {
  mode: 'approve' | 'reject' | null;
  onClose: () => void;
  userName?: string;
  belowCount: number;
  onDecide: (approve: boolean, note: string | undefined) => void;
}

function LeaveDecisionDialog({ mode, onClose, userName, belowCount, onDecide }: LeaveDecisionDialogProps) {
  const reject = mode === 'reject';
  return (
    <DecisionDialog
      open={mode !== null}
      onOpenChange={(o) => !o && onClose()}
      title={reject ? 'Recusar folga' : 'Aprovar folga'}
      description={`${userName ?? 'O membro'} será avisado da sua decisão.`}
      confirmLabel={reject ? 'Recusar' : 'Aprovar'}
      destructive={reject}
      onConfirm={(note) => onDecide(!reject, note)}
    >
      {!reject && belowCount ? (
        <p className="tone-warn rounded-lg border px-3 py-2 text-sm">
          {belowCount === 1 ? 'Um turno ficará' : `${belowCount} turnos ficarão`} abaixo do mínimo. Depois de aprovar,
          você pode convocar extra para {belowCount === 1 ? 'ele' : 'eles'}.
        </p>
      ) : null}
    </DecisionDialog>
  );
}

export function LeaveDecisionCard({ leave, ...props }: LeaveDecisionCardProps) {
  const { user, decider, groupName, impacts, below, mode, setMode, decide } = useLeaveDecision(leave);
  const pending = leave.status === 'pending';

  return (
    <RequestCard
      data-status={leave.status}
      media={<UserAvatar user={user} size="lg" />}
      title={user?.name ?? 'Membro'}
      subtitle={`${LEAVE_REASON_LABEL[leave.reason]} · pedido ${formatDateTime(leave.createdAt)}`}
      status={<RequestStatusBadge status={leave.status} />}
      footer={
        pending ? (
          <>
            <Button className="h-11 flex-1" onClick={() => setMode('approve')}>
              <Check aria-hidden /> Aprovar
            </Button>
            <Button variant="outline" className="h-11 flex-1" onClick={() => setMode('reject')}>
              <X aria-hidden /> Recusar
            </Button>
          </>
        ) : undefined
      }
      {...props}
    >
      {leave.note ? <p className="text-sm text-muted-foreground">“{leave.note}”</p> : null}
      <LeaveShifts leave={leave} impacts={impacts} groupName={groupName} />
      {leave.decidedAt ? (
        <DecisionNote
          verb={leave.status === 'rejected' ? 'Recusado' : 'Aprovado'}
          decidedBy={decider?.name}
          decidedAt={leave.decidedAt}
          note={leave.managerNote}
        />
      ) : null}
      <LeaveDecisionDialog
        mode={mode}
        onClose={() => setMode(null)}
        userName={user?.name}
        belowCount={below.length}
        onDecide={decide}
      />
    </RequestCard>
  );
}
