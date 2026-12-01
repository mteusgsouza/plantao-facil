import type { ComponentProps } from 'react';
import { AnimatedBackdrop } from '@/components/common/AnimatedBackdrop';
import { BrandOrbit } from '@/components/common/BrandOrbit';
import { cn } from '@/lib/utils';
import { LandingCtaButton } from './LandingCtaButton';

export interface LandingCtaProps extends ComponentProps<'section'> {
  classNames?: Partial<Record<'root' | 'inner' | 'title', string>>;
}

/** Faixa final de chamada para entrar. */
export function LandingCta({ className, classNames, ...props }: LandingCtaProps) {
  return (
    <section
      data-slot="landing-cta"
      {...props}
      className={cn('relative isolate overflow-hidden border-t py-20', classNames?.root, className)}
    >
      <AnimatedBackdrop />
      <div className={cn('mx-auto flex max-w-2xl flex-col items-center gap-6 px-4 text-center', classNames?.inner)}>
        <BrandOrbit className="size-40" classNames={{ logo: 'size-20' }} />
        <h2
          className={cn('font-display text-3xl font-bold tracking-tight text-balance md:text-4xl', classNames?.title)}
        >
          Sua equipe organizada a partir de hoje
        </h2>
        <p className="text-muted-foreground">Entre com Google e tenha sua escala no calendário em minutos.</p>
        <LandingCtaButton />
      </div>
    </section>
  );
}
