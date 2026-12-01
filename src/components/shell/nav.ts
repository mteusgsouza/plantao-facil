import {
  BarChart3,
  CalendarDays,
  FileText,
  LayoutDashboard,
  Menu,
  PlusCircle,
  Repeat,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Chave para badge dinâmico (resolvido no AppShell). */
  badge?: 'swaps';
}

export const MEMBER_NAV: NavItem[] = [
  { href: '/calendario', label: 'Calendário', icon: CalendarDays },
  { href: '/grupo', label: 'Grupo', icon: Users },
  { href: '/trocas', label: 'Trocas', icon: Repeat, badge: 'swaps' },
  { href: '/meu-mes', label: 'Meu mês', icon: BarChart3 },
  { href: '/mais', label: 'Mais', icon: Menu },
];

/** Navegação quando "Ver como: Gerente" — só ferramentas do gerente (5 itens, cabe na barra inferior). */
export const MANAGER_NAV: NavItem[] = [
  { href: '/gerente', label: 'Lotação', icon: LayoutDashboard },
  { href: '/grupo', label: 'Escala', icon: Users },
  { href: '/gerente/extra', label: 'Extra', icon: PlusCircle },
  { href: '/gerente/relatorio', label: 'Relatório', icon: FileText },
  { href: '/mais', label: 'Mais', icon: Menu },
];

export function navFor(manager: boolean): NavItem[] {
  return manager ? MANAGER_NAV : MEMBER_NAV;
}

export function isActive(pathname: string, href: string): boolean {
  if (href === '/gerente') return pathname === '/gerente';
  if (href === '/trocas') return pathname.startsWith('/trocas');
  return pathname === href || pathname.startsWith(href + '/');
}
