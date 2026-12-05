'use client';

import { Hourglass } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { firstName } from '@/lib/format';
import { managersOfGroup } from '@/lib/mock/requestSelectors';
import { groupById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { patternSummary } from '@/lib/schedule/patternSummary';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface PendingJoinNoticeProps extends ComponentProps<'div'> {
  groupName: string;
  managerName?: string;
  /** Escala pedida, ex.: "12x36 · 07h–19h". */
  summary: string;
  /** `join` = entrada no grupo; `change` = mudança de escala de quem já participa. */
  kind?: 'join' | 'change';
  /** Protótipo: simula a decisão do gerente. Sem os dois callbacks, os botões não aparecem. */
  onApprove?: () => void;
  onReject?: () => void;
}

/** Aviso calmo: a entrada no grupo aguarda o gerente conferir a escala informada. */
export function PendingJoinNotice({
  groupName,
  managerName,
  summary,
  kind = 'join',
  onApprove,
  onReject,
  className,
  ...props
}: PendingJoinNoticeProps) {
  const manager = managerName ? firstName(managerName) : 'O gerente';
  return (
    <div
      data-slot="pending-join-notice"
      data-state="pending"
      data-kind={kind}
      {...props}
      className={cn('flex flex-col gap-3 rounded-xl border p-3 text-sm', TONES.swapped.soft, className)}
    >
      <div className="flex items-start gap-3">
        <Hourglass className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          <strong>
            {kind === 'join' ? 'Entrada' : 'Mudança de escala'} aguardando aprovação · {groupName}.
          </strong>{' '}
          {manager} vai conferir {kind === 'join' ? 'sua escala' : 'a escala nova'} (
          <span className="num">{summary}</span>).
        </p>
      </div>
      {onApprove && onReject ? (
        <div data-slot="demo-actions" className="rounded-lg border border-dashed p-2">
          <p className="mb-1.5 text-xs opacity-80">Protótipo: simule a resposta de {manager}.</p>
          <div className="flex gap-2">
            <Button variant="outline" className="h-11 flex-1 px-2 text-xs" onClick={onApprove}>
              Simular aprovação
            </Button>
            <Button variant="outline" className="h-11 flex-1 px-2 text-xs" onClick={onReject}>
              Simular recusa
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export interface PendingJoinNoticesProps extends ComponentProps<'div'> {
  /** Também mostra os pedidos de mudança de escala pendentes (padrão: só entrada no grupo). */
  includeChanges?: boolean;
}

/** Um aviso para cada pedido de entrada (e, opcionalmente, de mudança de escala) pendente do usuário atual. */
export function PendingJoinNotices({ includeChanges = false, className, ...props }: PendingJoinNoticesProps) {
  const { state, currentUserId, decidePattern } = useMockStore();
  // "Simular resposta" só existe para grupos de exemplo; nos grupos reais quem decide é o gerente de verdade.
  const isDemo = (groupId: string) => !groupById(state, groupId)?.remote;
  const joins = state.patternRequests.filter(
    (r) => r.userId === currentUserId && r.status === 'pending' && (r.kind === 'join' || includeChanges),
  );
  if (joins.length === 0) return null;
  return (
    <div data-slot="pending-join-notices" {...props} className={cn('flex flex-col gap-2', className)}>
      {joins.map((r) => (
        <PendingJoinNotice
          key={r.id}
          groupName={groupById(state, r.groupId)?.name ?? 'grupo'}
          managerName={managersOfGroup(state, r.groupId)[0]?.name}
          summary={patternSummary(r.pattern)}
          kind={r.kind}
          onApprove={isDemo(r.groupId) ? () => void decidePattern(r.id, { decision: 'approved' }) : undefined}
          onReject={isDemo(r.groupId) ? () => void decidePattern(r.id, { decision: 'rejected' }) : undefined}
        />
      ))}
    </div>
  );
}
