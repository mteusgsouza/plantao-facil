import { Suspense } from 'react';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { TeamOnlyGate } from '@/components/personal/TeamOnlyGate';
import { SwapComposer } from '@/components/views/swaps/SwapComposer';

export default function NovaTrocaPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TeamOnlyGate>
        <SwapComposer />
      </TeamOnlyGate>
    </Suspense>
  );
}
