import type { ComponentProps } from 'react';
import { AnimatedBackdrop } from '@/components/common/AnimatedBackdrop';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { LandingCtaButton } from './LandingCtaButton';
import { LandingPhone } from './LandingPhone';

export interface LandingHeroProps extends ComponentProps<'section'> {
  classNames?: Partial<Record<'root' | 'inner' | 'copy' | 'title' | 'subtitle' | 'actions' | 'visual', string>>;
}

/** Abertura da landing: promessa, botão "Usar grátis" e prévia do app sobre fundo colorido animado. */
export function LandingHero({ className, classNames, ...props }: LandingHeroProps) {
  return (
    <section
      data-slot="landing-hero"
      {...props}
      className={cn('relative isolate overflow-hidden', classNames?.root, className)}
    >
      <AnimatedBackdrop intensity="vivid" />
      <div
        className={cn(
          'mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 md:grid-cols-[1.1fr_0.9fr] md:py-24',
          classNames?.inner,
        )}
      >
        <div className={cn('space-y-6 text-center md:text-left', classNames?.copy)}>
          <Badge variant="secondary" className="h-7 px-3 text-sm">
            Meu Plantão · grátis para equipes de saúde
          </Badge>
          <h1
            data-slot="landing-hero-title"
            className={cn(
              'font-display text-4xl leading-tight font-extrabold tracking-tight text-balance md:text-6xl',
              classNames?.title,
            )}
          >
            Seus plantões, trocas e folgas num lugar só
          </h1>
          <p
            className={cn(
              'mx-auto max-w-xl text-lg font-medium text-balance text-foreground/85 md:mx-0',
              classNames?.subtitle,
            )}
          >
            O Meu Plantão é um aplicativo gratuito para profissionais e equipes de saúde organizarem a escala de
            plantões. Use sozinho ou com a sua equipe: veja seus plantões no calendário, troque plantões com colegas,
            peça folga ou extra, e o gestor acompanha quem está de plantão.
          </p>
          <div
            className={cn('flex flex-col gap-3 sm:flex-row sm:justify-center md:justify-start', classNames?.actions)}
          >
            <LandingCtaButton />
            <LandingCtaButton variant="outline" render={<a href="#funcionalidades" />}>
              Ver funcionalidades
            </LandingCtaButton>
          </div>
          <p className="text-sm text-muted-foreground">
            Entre com o Google ou com e-mail e senha. Sem cartão. Abre como aplicativo no celular.
          </p>
        </div>
        <div className={cn('relative flex items-center justify-center', classNames?.visual)}>
          <LandingPhone className="relative" />
        </div>
      </div>
    </section>
  );
}
