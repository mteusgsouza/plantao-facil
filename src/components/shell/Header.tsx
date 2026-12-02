'use client';

import Link from 'next/link';
import { Bell } from 'lucide-react';
import type { ComponentProps } from 'react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { isLocalDev } from '@/lib/env';
import { cn } from '@/lib/utils';
import { CountBadge } from './NavLink';
import { useShellState } from './useShellState';

export type HeaderProps = Omit<ComponentProps<'header'>, 'children'>;

/** Topo do app: marca (mobile), grupo ativo, "Ver como" e sino de notificações. */
export function Header({ className, ...props }: HeaderProps) {
  const { groups, activeGroupId, setActiveGroupId, viewAs, setViewAs, unread } = useShellState();
  return (
    <header
      data-slot="app-header"
      {...props}
      className={cn(
        'sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80',
        className,
      )}
    >
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2">
        <Link href="/calendario" className="md:hidden">
          <BrandLogo size="sm" />
        </Link>
        {groups.length > 0 ? (
          <>
            <label className="sr-only" htmlFor="group-select">
              Grupo ativo
            </label>
            <select
              id="group-select"
              value={activeGroupId}
              onChange={(e) => setActiveGroupId(e.target.value)}
              className="h-8 max-w-[11rem] min-w-[7.5rem] flex-1 rounded-lg border bg-background px-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-none"
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          {isLocalDev ? (
            <div className="flex items-center gap-1.5">
              <span className="hidden text-xs text-muted-foreground sm:inline" aria-hidden>
                Ver como:
              </span>
              <SegmentedControl
                variant="compact"
                label="Ver como"
                value={viewAs}
                onChange={setViewAs}
                options={[
                  { value: 'member', label: 'Membro' },
                  { value: 'manager', label: 'Gerente' },
                ]}
              />
            </div>
          ) : null}
          <Link
            href="/notificacoes"
            aria-label={unread ? `Notificações (${unread} não lidas)` : 'Notificações'}
            className="relative flex size-9 items-center justify-center rounded-lg hover:bg-muted"
          >
            <Bell className="size-5" />
            <CountBadge n={unread} />
          </Link>
        </div>
      </div>
    </header>
  );
}
