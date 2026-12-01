import Link from 'next/link';
import type { ComponentProps } from 'react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { cn } from '@/lib/utils';

export interface LandingFooterProps extends ComponentProps<'footer'> {
  classNames?: Partial<Record<'root' | 'inner' | 'links' | 'link', string>>;
}

const LINK =
  'inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline';

/** Rodapé: marca, links legais e direitos. */
export function LandingFooter({ className, classNames, ...props }: LandingFooterProps) {
  return (
    <footer data-slot="landing-footer" {...props} className={cn('border-t py-8', classNames?.root, className)}>
      <div
        className={cn(
          'mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 md:flex-row',
          classNames?.inner,
        )}
      >
        <BrandLogo />
        <nav aria-label="Documentos legais" className={cn('flex items-center gap-4', classNames?.links)}>
          <Link href="/privacy-policy" className={cn(LINK, classNames?.link)}>
            Política de Privacidade
          </Link>
          <Link href="/terms-of-service" className={cn(LINK, classNames?.link)}>
            Termos de Uso
          </Link>
        </nav>
        <p className="text-sm text-muted-foreground">© Meu Plantão</p>
      </div>
    </footer>
  );
}
