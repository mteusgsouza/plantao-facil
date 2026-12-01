import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export interface SwapStepTitleProps extends Omit<ComponentProps<'h2'>, 'children'> {
  n: number;
  children: string;
}

export function SwapStepTitle({ n, children, className, ...props }: SwapStepTitleProps) {
  return (
    <h2
      data-slot="swap-step-title"
      {...props}
      className={cn('mb-2 flex items-center gap-2 font-display text-base font-bold', className)}
    >
      <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground num">
        {n}
      </span>
      {children}
    </h2>
  );
}
