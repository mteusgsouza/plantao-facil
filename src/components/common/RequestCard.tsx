import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Part = 'root' | 'header' | 'media' | 'title' | 'subtitle' | 'body' | 'footer';

export interface RequestCardProps extends Omit<ComponentProps<'li'>, 'title'> {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Slot à esquerda do título (avatar) */
  media?: ReactNode;
  /** Slot à direita do título (badge de status) */
  status?: ReactNode;
  /** Botões de ação, abaixo do corpo */
  footer?: ReactNode;
  classNames?: Partial<Record<Part, string>>;
}

/** Cartão de pedido (folga ou oferta de extra): cabeçalho com pessoa/título e status, corpo livre e rodapé de ações. */
export function RequestCard({
  title,
  subtitle,
  media,
  status,
  footer,
  children,
  className,
  classNames,
  ...props
}: RequestCardProps) {
  return (
    <li
      data-slot="request-card"
      {...props}
      className={cn('flex flex-col gap-3 rounded-xl border bg-card p-3', classNames?.root, className)}
    >
      <div data-slot="request-card-header" className={cn('flex items-start gap-3', classNames?.header)}>
        {media ? (
          <span data-slot="request-card-media" className={cn('shrink-0', classNames?.media)}>
            {media}
          </span>
        ) : null}
        <div className="min-w-0 flex-1">
          <p data-slot="request-card-title" className={cn('text-sm font-semibold', classNames?.title)}>
            {title}
          </p>
          {subtitle ? (
            <p
              data-slot="request-card-subtitle"
              className={cn('mt-0.5 text-xs text-muted-foreground', classNames?.subtitle)}
            >
              {subtitle}
            </p>
          ) : null}
        </div>
        {status}
      </div>
      {children ? (
        <div data-slot="request-card-body" className={cn('flex flex-col gap-2', classNames?.body)}>
          {children}
        </div>
      ) : null}
      {footer ? (
        <div data-slot="request-card-footer" className={cn('flex flex-wrap gap-2', classNames?.footer)}>
          {footer}
        </div>
      ) : null}
    </li>
  );
}
