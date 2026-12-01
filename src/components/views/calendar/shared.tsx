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

/** Controle segmentado simples (alvos de toque >= 44px). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; dotColor?: string }[];
  label: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('inline-flex flex-wrap gap-1 rounded-xl bg-muted p-1', className)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === o.value ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.dotColor ? (
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: o.dotColor }} aria-hidden />
          ) : null}
          {o.label}
        </button>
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
