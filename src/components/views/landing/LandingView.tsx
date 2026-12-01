import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { LandingCta } from './LandingCta';
import { LandingFeatures } from './LandingFeatures';
import { LandingFooter } from './LandingFooter';
import { LandingHero } from './LandingHero';
import { LandingManager } from './LandingManager';
import { LandingNav } from './LandingNav';
import { LandingPrivacy } from './LandingPrivacy';
import { LandingSteps } from './LandingSteps';

/** Página inicial pública: apresenta o app, destaca os ganhos do gestor e leva para o login. */
export function LandingView({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div data-slot="landing-view" {...props} className={cn('flex min-h-dvh flex-col overflow-x-clip', className)}>
      <LandingNav />
      <main className="flex-1">
        <LandingHero />
        <LandingFeatures />
        <LandingManager />
        <LandingSteps />
        <LandingPrivacy />
        <LandingCta />
      </main>
      <LandingFooter />
    </div>
  );
}
