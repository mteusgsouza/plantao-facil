'use client';

import { Suspense } from 'react';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { ExtraView } from '@/components/views/manager/ExtraView';

export default function ExtraPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="dashboard" />}>
      <ExtraView />
    </Suspense>
  );
}
