'use client';

import { Menu } from 'lucide-react';
import Link from 'next/link';
import { useState, type ComponentProps } from 'react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { NAV_LINKS, SIGN_IN_PATH } from './landingContent';
import { useActiveSection } from './useActiveSection';

export interface LandingNavProps extends ComponentProps<'header'> {
  classNames?: Partial<Record<'root' | 'inner' | 'links' | 'link' | 'cta', string>>;
}

const LINK =
  'inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[active=true]:bg-muted data-[active=true]:text-foreground';

/** Barra fixa no topo da landing: marca, âncoras das seções e "Usar grátis". No celular, as âncoras vão para um menu. */
export function LandingNav({ className, classNames, ...props }: LandingNavProps) {
  const [open, setOpen] = useState(false);
  const active = useActiveSection(NAV_LINKS.map((l) => l.id));
  return (
    <header
      data-slot="landing-nav"
      {...props}
      className={cn(
        'sticky top-0 z-40 border-b bg-background/80 backdrop-blur supports-backdrop-filter:bg-background/70',
        classNames?.root,
        className,
      )}
    >
      <div className={cn('mx-auto flex h-16 max-w-6xl items-center gap-2 px-4', classNames?.inner)}>
        <Link href="/" aria-label="Meu Plantão, início" className="mr-auto md:mr-6">
          <BrandLogo />
        </Link>
        <nav aria-label="Seções" className={cn('mr-auto hidden items-center gap-1 md:flex', classNames?.links)}>
          {NAV_LINKS.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              data-slot="landing-nav-link"
              data-active={active === id}
              className={cn(LINK, classNames?.link)}
            >
              {label}
            </a>
          ))}
        </nav>
        <Button
          nativeButton={false}
          render={<Link href={SIGN_IN_PATH} />}
          className={cn('h-11 px-4 text-sm', classNames?.cta)}
        >
          Usar grátis
        </Button>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={<Button variant="ghost" size="icon" aria-label="Abrir menu" className="size-11 md:hidden" />}
          >
            <Menu className="size-5" aria-hidden />
          </SheetTrigger>
          <SheetContent side="right" className="p-4">
            <SheetTitle className="font-display text-lg">Menu</SheetTitle>
            <nav aria-label="Seções" className="flex flex-col gap-1">
              {NAV_LINKS.map(({ id, label }) => (
                <a
                  key={id}
                  href={`#${id}`}
                  data-slot="landing-nav-link"
                  data-active={active === id}
                  onClick={() => setOpen(false)}
                  className={cn(LINK, 'text-base', classNames?.link)}
                >
                  {label}
                </a>
              ))}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
