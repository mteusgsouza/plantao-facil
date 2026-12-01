'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarRange } from 'lucide-react';
import { Suspense, type ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { Header } from './Header';
import { NavLink } from './NavLink';
import { isActive } from './nav';
import { useShellState } from './useShellState';

function BottomNav({ className, ...props }: Omit<ComponentProps<'nav'>, 'children'>) {
  const pathname = usePathname();
  const { items, badges } = useShellState();
  return (
    <nav
      data-slot="bottom-nav"
      aria-label="Navegação principal"
      {...props}
      className={cn(
        'fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden',
        className,
      )}
    >
      <ul className="flex [scrollbar-width:none] overflow-x-auto">
        {items.map((it) => (
          <NavLink
            key={it.href}
            item={it}
            active={isActive(pathname, it.href)}
            badge={it.badge ? (badges[it.badge] ?? 0) : 0}
            layout="bottom"
          />
        ))}
      </ul>
    </nav>
  );
}

function Sidebar({ className, ...props }: Omit<ComponentProps<'aside'>, 'children'>) {
  const pathname = usePathname();
  const { items, badges, viewAs } = useShellState();
  return (
    <aside
      data-slot="sidebar"
      {...props}
      className={cn(
        'sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-4 border-r bg-sidebar p-4 text-sidebar-foreground md:flex',
        className,
      )}
    >
      <Link href="/calendario" className="flex items-center gap-2 px-2 text-lg font-semibold">
        <CalendarRange className="size-6 text-brand" aria-hidden /> Escala
      </Link>
      <nav aria-label="Navegação principal">
        <ul className="flex flex-col gap-0.5">
          {items.map((it) => (
            <NavLink
              key={it.href}
              item={it}
              active={isActive(pathname, it.href)}
              badge={it.badge ? (badges[it.badge] ?? 0) : 0}
              layout="side"
            />
          ))}
        </ul>
      </nav>
      <p className="mt-auto px-2 text-xs text-muted-foreground">
        Mock · dados fictícios{viewAs === 'manager' ? ' · visão do gerente' : ''}
      </p>
    </aside>
  );
}

export interface AppShellProps extends ComponentProps<'div'> {
  classNames?: Partial<Record<'root' | 'sidebar' | 'header' | 'column' | 'main' | 'bottomNav', string>>;
}

/** Casca do app: sidebar (md+), header, conteúdo e bottom nav (mobile). `className` vai ao contêiner raiz. */
export function AppShell({ children, className, classNames, ...props }: AppShellProps) {
  return (
    <div data-slot="app-shell" {...props} className={cn('flex min-h-dvh', classNames?.root, className)}>
      <Suspense fallback={<div className="hidden w-60 shrink-0 border-r md:block" />}>
        <Sidebar className={classNames?.sidebar} />
      </Suspense>
      <div data-slot="app-column" className={cn('flex min-w-0 flex-1 flex-col', classNames?.column)}>
        <Header className={classNames?.header} />
        <main
          data-slot="app-main"
          className={cn('mx-auto w-full max-w-3xl flex-1 px-4 pt-4 pb-24 md:pb-8', classNames?.main)}
        >
          {children}
        </main>
      </div>
      <Suspense fallback={null}>
        <BottomNav className={classNames?.bottomNav} />
      </Suspense>
    </div>
  );
}
