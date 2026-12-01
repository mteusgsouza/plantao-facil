import { Suspense } from 'react';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { LeaveComposer } from '@/components/views/requests/LeaveComposer';

export default function NovaFolgaPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LeaveComposer />
    </Suspense>
  );
}
