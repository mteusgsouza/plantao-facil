import { Suspense } from 'react';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { ShiftDetail } from '@/components/views/calendar/ShiftDetail';

/** `useParams()` no cliente precisa de <Suspense> com `cacheComponents` (senão o console avisa). */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ShiftDetail />
    </Suspense>
  );
}
