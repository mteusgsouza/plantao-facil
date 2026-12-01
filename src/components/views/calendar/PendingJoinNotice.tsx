'use client';

import { Hourglass } from 'lucide-react';
import type { ComponentProps } from 'react';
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
}

/** Aviso calmo: a entrada no grupo aguarda o gerente conferir a escala informada. */
export function PendingJoinNotice({ groupName, managerName, summary, className, ...props }: PendingJoinNoticeProps) {
  return (
    <div
      data-slot="pending-join-notice"
      data-state="pending"
      {...props}
      className={cn('flex items-start gap-3 rounded-xl border p-3 text-sm', TONES.swapped.soft, className)}
    >
      <Hourglass className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>
        <strong>Aguardando aprovação · {groupName}.</strong> {managerName ? firstName(managerName) : 'O gerente'} vai
        conferir sua escala (<span className="num">{summary}</span>).
      </p>
    </div>
  );
}

/** Um aviso para cada pedido de entrada pendente do usuário atual. */
export function PendingJoinNotices({ className, ...props }: ComponentProps<'div'>) {
  const { state, currentUserId } = useMockStore();
  const joins = state.patternRequests.filter(
    (r) => r.userId === currentUserId && r.kind === 'join' && r.status === 'pending',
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
        />
      ))}
    </div>
  );
}
