'use client';

import { useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';

/** Skeleton simples até o store hidratar. */
export function ViewSkeleton({ rows = 3, className, ...props }: { rows?: number } & React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="view-skeleton"
      aria-busy="true"
      aria-label="Carregando"
      {...props}
      className={cn('flex flex-col gap-3', className)}
    >
      <div className="h-7 w-48 animate-pulse rounded-md bg-muted" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}

/** true quando a viewport é >= md (768px). SSR: false. */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia('(min-width: 768px)');
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    () => window.matchMedia('(min-width: 768px)').matches,
    () => false,
  );
}
