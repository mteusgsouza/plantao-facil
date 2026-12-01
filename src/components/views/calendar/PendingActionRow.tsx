import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Part = 'root' | 'icon' | 'body' | 'eyebrow' | 'title' | 'subtitle' | 'actions';

export interface PendingActionRowProps extends Omit<ComponentProps<'li'>, 'title'> {
  /** Ícone do tipo de pendência, já dentro do bloco colorido. */
  icon: ReactNode;
  /** Classe de tom (`tone-extra`, `tone-swapped`…) do bloco do ícone e do rótulo. */
  tone: string;
  /** Tipo da pendência: "Pedido de troca", "Plantão extra · 1 vaga". */
  eyebrow: ReactNode;
  /** Classe de cor do texto do rótulo (ex.: `text-extra-fg`). */
  eyebrowClassName?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Botões, alinhados à direita embaixo do texto. */
  actions?: ReactNode;
  classNames?: Partial<Record<Part, string>>;
}

/** Botão compacto (36px visíveis) com área de toque de 44px vazando por um pseudo-elemento. */
export const COMPACT_ACTION = 'relative h-9 px-4 before:absolute before:inset-x-0 before:-inset-y-1';

/** Uma linha da lista "Para você responder": ícone do tipo, o que é, quando e as ações. */
export function PendingActionRow({
  icon,
  tone,
  eyebrow,
  eyebrowClassName,
  title,
  subtitle,
  actions,
  children,
  className,
  classNames,
  ...props
}: PendingActionRowProps) {
  return (
    <li data-slot="pending-action" {...props} className={cn('flex gap-3 p-3', classNames?.root, className)}>
      <span
        data-slot="pending-action-icon"
        aria-hidden
        className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl border', tone, classNames?.icon)}
      >
        {icon}
      </span>
      <div data-slot="pending-action-body" className={cn('min-w-0 flex-1 text-sm', classNames?.body)}>
        <p
          data-slot="pending-action-eyebrow"
          className={cn('text-xs font-semibold', eyebrowClassName, classNames?.eyebrow)}
        >
          {eyebrow}
        </p>
        <p data-slot="pending-action-title" className={cn('font-semibold', classNames?.title)}>
          {title}
        </p>
        {subtitle ? (
          <p data-slot="pending-action-subtitle" className={cn('truncate text-muted-foreground', classNames?.subtitle)}>
            {subtitle}
          </p>
        ) : null}
        {children}
        {actions ? (
          <div data-slot="pending-action-actions" className={cn('mt-2 flex justify-end gap-2', classNames?.actions)}>
            {actions}
          </div>
        ) : null}
      </div>
    </li>
  );
}
