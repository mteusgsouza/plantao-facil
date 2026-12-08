import { Suspense } from 'react';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { TeamOnlyGate } from '@/components/personal/TeamOnlyGate';
import { LeaveComposer } from '@/components/views/requests/LeaveComposer';

export default function NovaFolgaPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TeamOnlyGate>
        <LeaveComposer />
      </TeamOnlyGate>
    </Suspense>
  );
}
