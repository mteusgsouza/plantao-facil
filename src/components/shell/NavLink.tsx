import Link from 'next/link';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import type { NavItem } from './nav';

/** Contador sobreposto ao canto de um ícone (trocas pendentes, notificações). Some quando `n` é 0. */
export function CountBadge({ n, className, ...props }: Omit<ComponentProps<'span'>, 'children'> & { n: number }) {
  if (!n) return null;
  return (
    <span
      data-slot="count-badge"
      {...props}
      className={cn(
        'absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-critical px-1 text-[10px] leading-none font-semibold text-on-solid num',
        className,
      )}
    >
      {n > 9 ? '9+' : n}
    </span>
  );
}

export interface NavLinkProps extends Omit<ComponentProps<'li'>, 'children'> {
  item: NavItem;
  active: boolean;
  badge: number;
  layout: 'bottom' | 'side';
  classNames?: Partial<Record<'root' | 'link' | 'icon' | 'label', string>>;
}

const LINK_LAYOUT = {
  bottom: 'flex flex-col items-center gap-0.5 px-2 py-2 text-[11px] font-medium',
  side: 'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-sidebar-accent',
} as const;
const LINK_ACTIVE = {
  bottom: 'text-brand',
  side: 'bg-sidebar-accent text-sidebar-accent-foreground',
} as const;

export function NavLink({ item, active, badge, layout, className, classNames, ...props }: NavLinkProps) {
  const Icon = item.icon;
  return (
    <li
      data-slot="nav-item"
      data-layout={layout}
      data-active={active ? '' : undefined}
      {...props}
      className={cn(layout === 'bottom' && 'min-w-[4.5rem] flex-1', classNames?.root, className)}
    >
      <Link
        data-slot="nav-link"
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'transition-colors',
          LINK_LAYOUT[layout],
          active ? LINK_ACTIVE[layout] : 'text-muted-foreground',
          classNames?.link,
        )}
      >
        <span data-slot="nav-icon" className={cn('relative', classNames?.icon)}>
          <Icon className="size-5" aria-hidden />
          <CountBadge n={badge} />
        </span>
        <span data-slot="nav-label" className={classNames?.label}>
          {item.label}
        </span>
      </Link>
    </li>
  );
}
