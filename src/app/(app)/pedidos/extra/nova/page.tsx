import { Suspense } from 'react';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { ExtraOfferComposer } from '@/components/views/requests/ExtraOfferComposer';

export default function NovaOfertaExtraPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ExtraOfferComposer />
    </Suspense>
  );
}
