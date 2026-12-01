'use client';

import { useSearchParams } from 'next/navigation';
import type { ComponentProps } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { cn } from '@/lib/utils';
import { SwapColleagueStep } from './SwapColleagueStep';
import { SwapOfferStep } from './SwapOfferStep';
import { SwapShiftStep } from './SwapShiftStep';
import { useSwapComposer } from './useSwapComposer';

export function SwapComposer({ className, ...props }: ComponentProps<'div'>) {
  const c = useSwapComposer(useSearchParams().get('shift'));
  if (!c.hydrated) return <PageSkeleton />;

  return (
    <div data-slot="swap-composer" {...props} className={cn('space-y-6 pb-6', className)}>
      <PageHeader title="Pedir troca" subtitle="Passe um plantão para um colega do grupo" back="/pedidos?tab=trocas" />
      <SwapShiftStep shift={c.shift} myShifts={c.myShifts} paramInvalid={c.paramInvalid} onChoose={c.chooseShift} />
      {c.shift ? (
        <SwapColleagueStep
          members={c.filtered}
          groupName={c.group?.name}
          targetId={c.targetId}
          query={c.query}
          onQueryChange={c.setQuery}
          onChoose={c.chooseTarget}
        />
      ) : null}
      {c.shift && c.target ? (
        <SwapOfferStep
          target={c.target}
          weeks={c.weeks}
          offered={c.offered}
          noCounter={c.noCounter}
          message={c.message}
          summary={c.summary}
          canSend={c.canSend}
          onToggleOffer={c.toggleOffer}
          onToggleNoCounter={c.toggleNoCounter}
          onMessageChange={c.setMessage}
          onSend={c.send}
        />
      ) : null}
    </div>
  );
}
