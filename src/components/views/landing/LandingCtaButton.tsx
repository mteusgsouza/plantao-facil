import Link from 'next/link';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { SIGN_IN_PATH } from './landingContent';

/** Botão grande que leva para a tela de entrada ("Usar grátis"). Aceita variant/size do Button. */
export function LandingCtaButton({ className, children = 'Usar grátis', ...props }: ComponentProps<typeof Button>) {
  return (
    <Button
      nativeButton={false}
      render={<Link href={SIGN_IN_PATH} />}
      data-slot="landing-cta-button"
      {...props}
      className={cn('h-12 px-6 text-base', className)}
    >
      {children}
    </Button>
  );
}
