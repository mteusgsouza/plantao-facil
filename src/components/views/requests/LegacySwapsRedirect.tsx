'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, type ComponentProps } from 'react';
import { PageSkeleton } from '@/components/common/PageSkeleton';

/** `/trocas` virou a aba Trocas de `/pedidos`; `?tab=enviadas` (antigo) vira a sub-aba `?sub=enviadas`. */
export function LegacySwapsRedirect({ className, ...props }: ComponentProps<'div'>) {
  const router = useRouter();
  const old = useSearchParams().get('tab');
  useEffect(() => {
    router.replace(old ? `/pedidos?tab=trocas&sub=${old}` : '/pedidos?tab=trocas');
  }, [router, old]);
  return <PageSkeleton {...props} className={className} />;
}
