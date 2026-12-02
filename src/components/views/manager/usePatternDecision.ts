'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { firstName } from '@/lib/format';
import { groupById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { useBusy } from '@/lib/ui/useBusy';
import type { PatternRequest } from '@/lib/types';

/** Dados e decisão (aprovar/recusar) de um pedido de escala na visão do gerente. */
export function usePatternDecision(request: PatternRequest) {
  const { state, decidePattern } = useMockStore();
  const [rejecting, setRejecting] = useState(false);
  const { busy, run } = useBusy();
  const user = userById(state, request.userId);
  const current = state.patterns.find((p) => p.userId === request.userId && p.groupId === request.groupId && p.active);

  const decide = (decision: 'approved' | 'rejected', note?: string) =>
    run(async () => {
      const r = await decidePattern(request.id, { decision, note });
      if (!r.ok) return toast.error(r.error ?? 'Não foi possível concluir.');
      const who = firstName(user?.name ?? 'Quem pediu');
      toast.success(
        decision === 'approved' ? `Escala aprovada. ${who} foi avisado.` : `Pedido recusado. ${who} foi avisado.`,
      );
    });

  return {
    user,
    decider: userById(state, request.decidedBy ?? ''),
    groupName: groupById(state, request.groupId)?.name,
    current,
    rejecting,
    setRejecting,
    busy,
    decide,
  };
}
