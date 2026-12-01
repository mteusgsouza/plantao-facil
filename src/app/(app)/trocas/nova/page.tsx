import { Suspense } from 'react';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { SwapComposer } from '@/components/views/swaps/SwapComposer';

export default function NovaTrocaPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SwapComposer />
    </Suspense>
  );
}
