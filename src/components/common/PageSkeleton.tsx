import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export interface PageSkeletonProps extends ComponentProps<'div'> {
  /** 'list' (padrão): título + `rows` cartões. 'dashboard': título, grade de 4 tiles e um bloco grande. */
  variant?: 'list' | 'dashboard';
  /** Só para variant='list'. Padrão 3. */
  rows?: number;
  classNames?: Partial<Record<'root' | 'title' | 'block', string>>;
}

const BLOCK = 'animate-pulse bg-muted';

/** Esqueleto enquanto o store hidrata. */
export function PageSkeleton({ variant = 'list', rows = 3, className, classNames, ...props }: PageSkeletonProps) {
  const block = (key: string | number, cls: string) => (
    <div key={key} data-slot="skeleton-block" className={cn(BLOCK, cls, classNames?.block)} />
  );
  return (
    <div
      data-slot="page-skeleton"
      data-variant={variant}
      aria-busy="true"
      aria-label="Carregando"
      {...props}
      className={cn('space-y-3', classNames?.root, className)}
    >
      <div data-slot="skeleton-title" className={cn(BLOCK, 'h-6 w-40 rounded-md', classNames?.title)} />
      {variant === 'dashboard' ? (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => block(i, 'h-20 rounded-xl'))}
          </div>
          {block('main', 'h-72 rounded-xl')}
        </>
      ) : (
        Array.from({ length: rows }).map((_, i) => block(i, 'h-20 rounded-xl'))
      )}
    </div>
  );
}
