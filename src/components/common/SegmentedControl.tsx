'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';
import { cn } from '@/lib/utils';

const rootVariants = cva('', {
  variants: {
    variant: {
      track: 'inline-flex flex-wrap gap-1 rounded-xl bg-muted p-1',
      chips: 'flex flex-wrap gap-2',
      compact: 'inline-flex rounded-lg border bg-muted p-0.5 text-xs font-medium',
    },
  },
  defaultVariants: { variant: 'track' },
});

const optionVariants = cva(
  'inline-flex items-center justify-center gap-1.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring',
  {
    variants: {
      variant: {
        track:
          'min-h-11 rounded-lg px-3 text-muted-foreground transition-colors hover:text-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm',
        chips:
          'min-h-11 rounded-full border bg-card px-4 hover:bg-muted data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground',
        // Alvo de toque de 44px sem aumentar o visual: a área clicável vaza por um pseudo-elemento.
        compact:
          'relative rounded-md px-2.5 py-1 text-xs text-muted-foreground transition-colors before:absolute before:inset-x-0 before:-inset-y-2.5 hover:text-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm',
      },
    },
    defaultVariants: { variant: 'track' },
  },
);

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** Cor (CSS) de uma bolinha antes do rótulo, ex.: cor do grupo. */
  dotColor?: string;
  icon?: ReactNode;
}

export interface SegmentedControlProps<T extends string>
  extends Omit<ComponentProps<'div'>, 'onChange' | 'children'>, VariantProps<typeof rootVariants> {
  value: T;
  onChange: (v: T) => void;
  options: SegmentedOption<T>[];
  /** Rótulo acessível do grupo (obrigatório). */
  label: string;
  classNames?: Partial<Record<'root' | 'option' | 'dot' | 'icon', string>>;
}

/** Controle segmentado de escolha única (`role="radiogroup"`, alvos >= 44px). Cada opção expõe `data-state="on|off"`. */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  variant,
  className,
  classNames,
  ...props
}: SegmentedControlProps<T>) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = options.findIndex((o) => o.value === value);
    const next = options[(i + step + options.length) % options.length]!;
    onChange(next.value);
    const radios = e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]');
    radios[options.indexOf(next)]?.focus();
  };
  return (
    <div
      data-slot="segmented-control"
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      {...props}
      className={cn(rootVariants({ variant }), classNames?.root, className)}
    >
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            data-slot="segmented-option"
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            data-state={on ? 'on' : 'off'}
            onClick={() => onChange(o.value)}
            className={cn(optionVariants({ variant }), classNames?.option)}
          >
            {o.icon ? (
              <span data-slot="segmented-icon" className={cn('shrink-0', classNames?.icon)} aria-hidden>
                {o.icon}
              </span>
            ) : null}
            {o.dotColor ? (
              <span
                data-slot="segmented-dot"
                className={cn('size-2.5 shrink-0 rounded-full', classNames?.dot)}
                style={{ backgroundColor: o.dotColor }}
                aria-hidden
              />
            ) : null}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
