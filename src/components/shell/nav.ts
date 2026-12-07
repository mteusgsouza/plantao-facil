import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  Inbox,
  LayoutDashboard,
  Menu,
  PlusCircle,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Chave para badge dinâmico (resolvido no AppShell). */
  badge?: 'requests' | 'managerRequests';
}

export const MEMBER_NAV: NavItem[] = [
  { href: '/calendario', label: 'Calendário', icon: CalendarDays },
  { href: '/grupo', label: 'Grupo', icon: Users },
  { href: '/pedidos', label: 'Pedidos', icon: ClipboardList, badge: 'requests' },
  { href: '/meu-mes', label: 'Meu mês', icon: BarChart3 },
  { href: '/mais', label: 'Mais', icon: Menu },
];

/** Navegação de quem é gerente do grupo ativo — só ferramentas do gerente (5 itens, cabe na barra inferior). */
export const MANAGER_NAV: NavItem[] = [
  { href: '/gerente', label: 'Lotação', icon: LayoutDashboard },
  { href: '/grupo', label: 'Escala', icon: Users },
  { href: '/gerente/pedidos', label: 'Pedidos', icon: Inbox, badge: 'managerRequests' },
  { href: '/gerente/extra', label: 'Extra', icon: PlusCircle },
  { href: '/mais', label: 'Mais', icon: Menu },
];

export function navFor(manager: boolean): NavItem[] {
  return manager ? MANAGER_NAV : MEMBER_NAV;
}

export function isActive(pathname: string, href: string): boolean {
  if (href === '/gerente') return pathname === '/gerente';
  // /trocas e /trocas/nova continuam existindo e pertencem à aba Pedidos.
  if (href === '/pedidos') return pathname.startsWith('/pedidos') || pathname.startsWith('/trocas');
  return pathname === href || pathname.startsWith(href + '/');
}
