'use client';

import { Suspense } from 'react';
import { PageSkeleton } from '@/components/views/manager/ManagerGate';
import { ExtraView } from '@/components/views/manager/ExtraView';

export default function ExtraPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ExtraView />
    </Suspense>
  );
}
