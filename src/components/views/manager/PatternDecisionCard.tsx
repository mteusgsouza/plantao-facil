'use client';

import { Check, X } from 'lucide-react';
import type { ComponentProps } from 'react';
import { DecisionNote } from '@/components/common/DecisionNote';
import { RequestCard } from '@/components/common/RequestCard';
import { RequestStatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Button } from '@/components/ui/button';
import { formatDate, formatDateTime } from '@/lib/format';
import { patternSummary } from '@/lib/schedule/patternSummary';
import type { PatternRequest } from '@/lib/types';
import { DecisionDialog } from './DecisionDialog';
import { usePatternDecision } from './usePatternDecision';

export interface PatternDecisionCardProps extends Omit<
  ComponentProps<typeof RequestCard>,
  'title' | 'status' | 'footer'
> {
  request: PatternRequest;
}

const KIND_LABEL: Record<PatternRequest['kind'], string> = {
  join: 'Quer entrar no grupo',
  change: 'Pedido de mudança de escala',
};

/** Pedido de escala na visão do gerente: quem, escala atual e pedida, e Aprovar/Recusar (com motivo opcional). */
export function PatternDecisionCard({ request, ...props }: PatternDecisionCardProps) {
  const { user, decider, current, rejecting, setRejecting, decide } = usePatternDecision(request);
  const pending = request.status === 'pending';
  const { pattern } = request;

  return (
    <RequestCard
      data-status={request.status}
      media={<UserAvatar user={user} size="lg" />}
      title={user?.name ?? 'Membro'}
      subtitle={`${KIND_LABEL[request.kind]} · pedido ${formatDateTime(request.createdAt)}`}
      status={<RequestStatusBadge status={request.status} />}
      footer={
        pending ? (
          <>
            <Button className="h-11 flex-1" onClick={() => decide('approved')}>
              <Check aria-hidden /> Aprovar
            </Button>
            <Button variant="outline" className="h-11 flex-1" onClick={() => setRejecting(true)}>
              <X aria-hidden /> Recusar
            </Button>
          </>
        ) : undefined
      }
      {...props}
    >
      {request.kind === 'change' && pending ? (
        <p className="text-sm text-muted-foreground">
          Atual: <span className="num">{current ? patternSummary(current) : 'sem escala cadastrada'}</span>
        </p>
      ) : null}
      <p className="text-sm font-medium">
        Pedida: <span className="num">{patternSummary(pattern)}</span>
        {pattern.anchorStart ? (
          <span className="font-normal text-muted-foreground">
            {' '}
            · começa em <span className="num">{formatDate(pattern.anchorStart)}</span>
          </span>
        ) : null}
      </p>
      {request.decidedAt ? (
        <DecisionNote
          verb={request.status === 'rejected' ? 'Recusado' : 'Aprovado'}
          decidedBy={decider?.name}
          decidedAt={request.decidedAt}
          note={request.note}
        />
      ) : null}
      <DecisionDialog
        open={rejecting}
        onOpenChange={setRejecting}
        title="Recusar pedido de escala"
        description={`${user?.name ?? 'O membro'} será avisado da sua decisão.`}
        confirmLabel="Recusar"
        destructive
        onConfirm={(note) => decide('rejected', note)}
      />
    </RequestCard>
  );
}
