import { Suspense } from 'react';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { PendingRequestsView } from '@/components/views/manager/PendingRequestsView';

export default function GerentePedidosPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="dashboard" />}>
      <PendingRequestsView />
    </Suspense>
  );
}
