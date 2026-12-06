'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { staffingIfLeave } from '@/lib/mock/requestSelectors';
import { groupById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { LeaveRequest } from '@/lib/types';
import { extraLinkFor } from './request-utils';

/** Dados e decisão (aprovar/recusar) de um pedido de folga na visão do gerente. */
export function useLeaveDecision(leave: LeaveRequest) {
  const { state, decideLeave } = useMockStore();
  const router = useRouter();
  const [mode, setMode] = useState<'approve' | 'reject' | null>(null);
  const impacts = staffingIfLeave(state, leave);
  const below = impacts.filter((i) => i.belowMin);

  const decide = async (approve: boolean, note: string | undefined) => {
    const r = await decideLeave(leave.id, { approve, managerNote: note });
    if (!r.ok) return toast.error(r.error);
    if (!approve) return toast.success('Folga recusada. Quem pediu foi avisado.');
    const first = below[0];
    toast.success('Folga aprovada. Quem pediu foi avisado.', {
      action: first
        ? {
            label: 'Convocar extra',
            onClick: () => router.push(extraLinkFor(first.shift.startsAt, first.shift.period)),
          }
        : undefined,
    });
  };

  return {
    user: userById(state, leave.userId),
    decider: userById(state, leave.decidedBy ?? ''),
    groupName: groupById(state, leave.groupId)?.name,
    impacts,
    below,
    mode,
    setMode,
    decide,
  };
}
