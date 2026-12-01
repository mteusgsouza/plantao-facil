import { Suspense } from 'react';
import { PageSkeleton } from '@/components/views/swaps/PageSkeleton';
import { SwapComposer } from '@/components/views/swaps/SwapComposer';

export default function NovaTrocaPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SwapComposer />
    </Suspense>
  );
}
