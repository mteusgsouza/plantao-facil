import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface LandingSectionProps extends Omit<ComponentProps<'section'>, 'title'> {
  title?: ReactNode;
  subtitle?: ReactNode;
  classNames?: Partial<Record<'root' | 'inner' | 'header' | 'title' | 'subtitle', string>>;
}

/** Casca de seção da landing: âncora com folga para a navbar, conteúdo centralizado e cabeçalho opcional. */
export function LandingSection({ title, subtitle, children, className, classNames, ...props }: LandingSectionProps) {
  return (
    <section
      data-slot="landing-section"
      {...props}
      className={cn('scroll-mt-20 py-16 md:py-24', classNames?.root, className)}
    >
      <div className={cn('mx-auto max-w-6xl px-4', classNames?.inner)}>
        {title ? (
          <header className={cn('mb-10 max-w-2xl space-y-3', classNames?.header)}>
            <h2
              data-slot="landing-section-title"
              className={cn(
                'font-display text-3xl font-bold tracking-tight text-balance md:text-4xl',
                classNames?.title,
              )}
            >
              {title}
            </h2>
            {subtitle ? (
              <p
                data-slot="landing-section-subtitle"
                className={cn('text-lg text-muted-foreground', classNames?.subtitle)}
              >
                {subtitle}
              </p>
            ) : null}
          </header>
        ) : null}
        {children}
      </div>
    </section>
  );
}
