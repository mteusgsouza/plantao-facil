import { Zap } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export const DOUBLE_FLAG_LABEL = 'Em dobra (24h seguidas)';

/**
 * Selo discreto "em dobra" para a visão do gerente: não diz onde nem quando é o outro plantão.
 * `corner`: sobreposto ao canto inferior direito de um `relative` (foto); `inline`: em linha, ao lado do nome.
 */
export function DoubleFlag({
  variant = 'corner',
  label = DOUBLE_FLAG_LABEL,
  className,
  ...props
}: Omit<ComponentProps<'span'>, 'children'> & { variant?: 'corner' | 'inline'; label?: string }) {
  return (
    <span
      data-slot="double-flag"
      data-variant={variant}
      role="img"
      title={label}
      aria-label={label}
      {...props}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border border-background bg-foreground text-background',
        variant === 'corner' ? 'pointer-events-none absolute -right-0.5 -bottom-0.5 size-3.5' : 'size-4',
        className,
      )}
    >
      <Zap className={variant === 'corner' ? 'size-2' : 'size-2.5'} aria-hidden />
    </span>
  );
}
