'use client';

import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface OptionCardProps extends Omit<ComponentProps<'button'>, 'onSelect'> {
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}

/** Cartão de escolha única (`role="radio"`): use dentro de um `role="radiogroup"`. Estado em `data-selected`. */
export function OptionCard({ selected, onSelect, children, className, ...props }: OptionCardProps) {
  return (
    <button
      data-slot="option-card"
      type="button"
      role="radio"
      aria-checked={selected}
      data-selected={selected ? '' : undefined}
      onClick={onSelect}
      {...props}
      className={cn(
        'flex min-h-[4.5rem] flex-col items-start justify-center gap-0.5 rounded-xl border bg-card p-3 text-left transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        selected ? 'border-primary bg-accent ring-2 ring-primary' : 'hover:bg-muted/60',
        className,
      )}
    >
      {children}
    </button>
  );
}
