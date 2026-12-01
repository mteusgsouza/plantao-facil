'use client';

import { Check } from 'lucide-react';
import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Part = 'root' | 'indicator' | 'media' | 'body' | 'title' | 'subtitle' | 'meta';

export interface SelectableRowProps extends Omit<ComponentProps<'div'>, 'title' | 'onChange'> {
  /** `checkbox` = múltipla escolha; `radio` = escolha única (use dentro de `role="radiogroup"`). */
  mode?: 'checkbox' | 'radio';
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Slot à esquerda do texto (ex.: avatar). */
  media?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Slot à direita (ex.: contagem, chip). */
  meta?: ReactNode;
  classNames?: Partial<Record<Part, string>>;
}

function Slot({ name, className, children }: { name: string; className: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <span data-slot={'selectable-row-' + name} className={className}>
      {children}
    </span>
  );
}

function Indicator({ mode, checked, className }: { mode: 'checkbox' | 'radio'; checked: boolean; className?: string }) {
  return (
    <span
      data-slot="selectable-row-indicator"
      data-state={checked ? 'checked' : 'unchecked'}
      aria-hidden
      className={cn(
        'flex size-5 shrink-0 items-center justify-center border border-input bg-background text-on-solid transition-colors',
        mode === 'radio' ? 'rounded-full' : 'rounded-md',
        'data-[state=checked]:border-brand data-[state=checked]:bg-brand',
        className,
      )}
    >
      {checked && mode === 'radio' ? <span className="size-2 rounded-full bg-on-solid" /> : null}
      {checked && mode === 'checkbox' ? <Check className="size-3.5" strokeWidth={3} /> : null}
    </span>
  );
}

/** Linha inteira clicável (alvo ≥ 44px) com indicador de checkbox/radio estilizado por tokens. */
export function SelectableRow({
  mode = 'checkbox',
  checked,
  onCheckedChange,
  disabled = false,
  media,
  title,
  subtitle,
  meta,
  className,
  classNames,
  onClick,
  onKeyDown,
  ...props
}: SelectableRowProps) {
  const toggle = () => {
    if (!disabled) onCheckedChange(mode === 'radio' ? true : !checked);
  };
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.target !== e.currentTarget) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      toggle();
    }
  };
  return (
    <div
      data-slot="selectable-row"
      data-state={checked ? 'checked' : 'unchecked'}
      data-disabled={disabled ? '' : undefined}
      role={mode}
      aria-checked={checked}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : 0}
      {...props}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) toggle();
      }}
      onKeyDown={handleKeyDown}
      className={cn(
        'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl border bg-card p-3 text-left transition-colors outline-none select-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50',
        'data-[state=checked]:border-brand/60 data-[state=checked]:bg-brand/10',
        'data-disabled:cursor-not-allowed data-disabled:opacity-50 data-disabled:hover:bg-card',
        classNames?.root,
        className,
      )}
    >
      <Indicator mode={mode} checked={checked} className={classNames?.indicator} />
      <Slot name="media" className={cn('shrink-0', classNames?.media)}>
        {media}
      </Slot>
      <span data-slot="selectable-row-body" className={cn('min-w-0 flex-1', classNames?.body)}>
        <span data-slot="selectable-row-title" className={cn('block truncate text-sm font-medium', classNames?.title)}>
          {title}
        </span>
        <Slot name="subtitle" className={cn('block text-xs text-muted-foreground', classNames?.subtitle)}>
          {subtitle}
        </Slot>
      </span>
      <Slot name="meta" className={cn('shrink-0 text-xs text-muted-foreground', classNames?.meta)}>
        {meta}
      </Slot>
    </div>
  );
}
