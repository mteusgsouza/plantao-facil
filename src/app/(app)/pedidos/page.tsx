import { Suspense } from 'react';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { TeamOnlyGate } from '@/components/personal/TeamOnlyGate';
import { RequestsView } from '@/components/views/requests/RequestsView';
import { SwapInbox } from '@/components/views/swaps/SwapInbox';

export default function PedidosPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TeamOnlyGate>
        <RequestsView swapsPanel={<SwapInbox embedded />} />
      </TeamOnlyGate>
    </Suspense>
  );
}
