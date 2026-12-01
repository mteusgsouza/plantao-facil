import { Suspense } from 'react';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { LegacySwapsRedirect } from '@/components/views/requests/LegacySwapsRedirect';

/** Caminho antigo: redireciona para a aba Trocas de /pedidos. */
export default function TrocasPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LegacySwapsRedirect />
    </Suspense>
  );
}
