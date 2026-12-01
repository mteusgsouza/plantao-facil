import { Suspense } from 'react';
import { PageSkeleton } from '@/components/views/swaps/PageSkeleton';
import { SwapInbox } from '@/components/views/swaps/SwapInbox';

export default function TrocasPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SwapInbox />
    </Suspense>
  );
}
