import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function GoogleMark({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="google-mark"
      title="Importado do Google Agenda"
      aria-label="Importado do Google Agenda"
      role="img"
      {...props}
      className={cn(
        'inline-flex size-5 items-center justify-center rounded-full border bg-background text-[11px] leading-none font-bold text-personal-fg',
        className,
      )}
    >
      G
    </span>
  );
}
