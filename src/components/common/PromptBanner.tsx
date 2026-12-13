import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface PromptBannerProps extends Omit<ComponentProps<'section'>, 'title'> {
  icon: ReactNode;
  title: ReactNode;
  /** Botões (alvos de 44px); ficam embaixo do texto no celular e ao lado no desktop. */
  actions?: ReactNode;
  classNames?: Partial<Record<'root' | 'icon' | 'title' | 'body' | 'actions', string>>;
}

/** Convite calmo e dispensável no topo da tela (instalar o app, ativar avisos). O texto vai em `children`. */
export function PromptBanner({ icon, title, actions, children, className, classNames, ...props }: PromptBannerProps) {
  return (
    <section
      data-slot="prompt-banner"
      {...props}
      className={cn(
        'flex flex-col gap-3 rounded-xl border bg-card p-3 text-sm shadow-xs sm:flex-row sm:items-center',
        classNames?.root,
        className,
      )}
    >
      <div className="flex flex-1 items-start gap-3">
        <span
          data-slot="prompt-banner-icon"
          aria-hidden
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand [&_svg]:size-5',
            classNames?.icon,
          )}
        >
          {icon}
        </span>
        <div className="min-w-0">
          <h2 data-slot="prompt-banner-title" className={cn('font-display font-semibold', classNames?.title)}>
            {title}
          </h2>
          <div data-slot="prompt-banner-body" className={cn('mt-0.5 text-muted-foreground', classNames?.body)}>
            {children}
          </div>
        </div>
      </div>
      {actions ? (
        <div data-slot="prompt-banner-actions" className={cn('flex shrink-0 gap-2 [&>*]:flex-1', classNames?.actions)}>
          {actions}
        </div>
      ) : null}
    </section>
  );
}
