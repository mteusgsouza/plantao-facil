'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, CalendarRange } from 'lucide-react';
import { Suspense, useSyncExternalStore, type ReactNode } from 'react';
import { groupsForUser, pendingSwapsForUser, unreadNotifications } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { cn } from '@/lib/utils';
import { isActive, navFor, type NavItem } from './nav';

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-critical px-1 num text-[10px] font-semibold leading-none text-white">
      {n > 9 ? '9+' : n}
    </span>
  );
}

const noopSubscribe = () => () => {};

/**
 * A nav fica dentro de <Suspense> e hidrata depois do provider já ter lido o localStorage.
 * Este hook local devolve false durante a hidratação do próprio componente, garantindo
 * que o HTML do servidor (sempre visão de membro, sem badges) bata com o primeiro render do cliente.
 */
function useIsClient() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function useNav() {
  const store = useMockStore();
  const isClient = useIsClient();
  const items = navFor(isClient && store.viewAs === 'manager');
  const badges: Record<string, number> = { swaps: isClient ? pendingSwapsForUser(store.state, store.currentUserId).length : 0 };
  return { items, badges };
}

function Header() {
  const store = useMockStore();
  const { state, activeGroupId, setActiveGroupId, viewAs, setViewAs, currentUserId, now } = store;
  const groups = groupsForUser(state, currentUserId);
  const unread = unreadNotifications(state, currentUserId, now).length;
  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2">
        <Link href="/calendario" className="flex items-center gap-1.5 font-semibold md:hidden">
          <CalendarRange className="size-5 text-primary" aria-hidden /> Escala
        </Link>
        <label className="sr-only" htmlFor="group-select">Grupo ativo</label>
        <select
          id="group-select"
          value={activeGroupId}
          onChange={(e) => setActiveGroupId(e.target.value)}
          className="h-8 min-w-[7.5rem] max-w-[11rem] flex-1 rounded-lg border bg-background px-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-none"
        >
          {groups.map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
        <div className="ml-auto flex items-center gap-2">
          <div role="group" aria-label="Ver como" className="flex items-center gap-1.5">
            <span className="hidden text-xs text-muted-foreground sm:inline">Ver como:</span>
            <div className="flex rounded-lg border bg-muted p-0.5 text-xs font-medium">
              {(['member', 'manager'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={viewAs === r}
                  onClick={() => setViewAs(r)}
                  className={cn(
                    'rounded-md px-2.5 py-1 transition-colors',
                    viewAs === r ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {r === 'member' ? 'Membro' : 'Gerente'}
                </button>
              ))}
            </div>
          </div>
          <Link
            href="/notificacoes"
            aria-label={unread ? `Notificações (${unread} não lidas)` : 'Notificações'}
            className="relative flex size-9 items-center justify-center rounded-lg hover:bg-muted"
          >
            <Bell className="size-5" />
            <Badge n={unread} />
          </Link>
        </div>
      </div>
    </header>
  );
}

function BottomNav() {
  const pathname = usePathname();
  const { items, badges } = useNav();
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="flex overflow-x-auto [scrollbar-width:none]">
        {items.map((it) => (
          <NavLink key={it.href} item={it} active={isActive(pathname, it.href)} badge={it.badge ? badges[it.badge] : 0} layout="bottom" />
        ))}
      </ul>
    </nav>
  );
}

function Sidebar() {
  const pathname = usePathname();
  const { items, badges } = useNav();
  const { viewAs: storeViewAs } = useMockStore();
  const viewAs = useIsClient() ? storeViewAs : 'member';
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-4 border-r bg-sidebar p-4 text-sidebar-foreground md:flex">
      <Link href="/calendario" className="flex items-center gap-2 px-2 text-lg font-semibold">
        <CalendarRange className="size-6 text-primary" aria-hidden /> Escala
      </Link>
      <nav aria-label="Navegação principal">
        <ul className="flex flex-col gap-0.5">
          {items.map((it) => (
            <NavLink key={it.href} item={it} active={isActive(pathname, it.href)} badge={it.badge ? badges[it.badge] : 0} layout="side" />
          ))}
        </ul>
      </nav>
      <p className="mt-auto px-2 text-xs text-muted-foreground">Mock · dados fictícios{viewAs === 'manager' ? ' · visão do gerente' : ''}</p>
    </aside>
  );
}

function NavLink({ item, active, badge, layout }: { item: NavItem; active: boolean; badge: number; layout: 'bottom' | 'side' }) {
  const Icon = item.icon;
  return (
    <li className={layout === 'bottom' ? 'min-w-[4.5rem] flex-1' : undefined}>
      <Link
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'transition-colors',
          layout === 'bottom'
            ? 'flex flex-col items-center gap-0.5 px-2 py-2 text-[11px] font-medium'
            : 'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-sidebar-accent',
          active
            ? layout === 'bottom' ? 'text-primary' : 'bg-sidebar-accent text-sidebar-accent-foreground'
            : 'text-muted-foreground',
        )}
      >
        <span className="relative">
          <Icon className="size-5" aria-hidden />
          <Badge n={badge} />
        </span>
        <span>{item.label}</span>
      </Link>
    </li>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <Suspense fallback={<div className="hidden w-60 shrink-0 border-r md:block" />}>
        <Sidebar />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-24 pt-4 md:pb-8">{children}</main>
      </div>
      <Suspense fallback={null}>
        <BottomNav />
      </Suspense>
    </div>
  );
}
