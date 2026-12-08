import { Suspense } from 'react';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { TeamOnlyGate } from '@/components/personal/TeamOnlyGate';
import { ExtraOfferComposer } from '@/components/views/requests/ExtraOfferComposer';

export default function NovaOfertaExtraPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TeamOnlyGate>
        <ExtraOfferComposer />
      </TeamOnlyGate>
    </Suspense>
  );
}
