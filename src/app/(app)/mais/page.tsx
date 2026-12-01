'use client';

import Link from 'next/link';
import {
  Bell,
  CalendarClock,
  CalendarDays,
  ChevronRight,
  FileText,
  RotateCcw,
  Settings,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { ThemePicker } from '@/components/common/ThemePicker';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Button } from '@/components/ui/button';
import { MANAGER_NAV } from '@/components/shell/nav';
import { SignOutButton } from '@/components/shell/SignOutButton';
import { withProfile } from '@/lib/auth/profile';
import { useAuthProfile } from '@/lib/auth/useAuthProfile';
import { userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';

const LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/escala', label: 'Minha escala', icon: CalendarClock },
  { href: '/agenda', label: 'Minha agenda pessoal', icon: CalendarDays },
  { href: '/notificacoes', label: 'Notificações', icon: Bell },
  { href: '/notificacoes/preferencias', label: 'Preferências de notificação', icon: Settings },
  { href: '/gerente/membros', label: 'Membros do grupo', icon: UserCog },
  { href: '/grupo', label: 'Grupo', icon: Users },
];

/** Só no modo gerente: o relatório saiu da barra inferior e mora aqui. */
const MANAGER_LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/gerente/relatorio', label: 'Relatório', icon: FileText },
];

function Row({ href, label, icon: Icon }: { href: string; label: string; icon: LucideIcon }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 px-3 py-3 text-sm font-medium hover:bg-muted/60">
        <Icon className="size-5 text-muted-foreground" aria-hidden />
        <span className="flex-1">{label}</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

export default function MaisPage() {
  const { state, currentUserId, viewAs, resetMock } = useMockStore();
  const { profile } = useAuthProfile();
  // Nome, e-mail e foto vêm do perfil real (Supabase); grupos e plantões ainda são do mock.
  const me = withProfile(userById(state, currentUserId), profile);
  return (
    <div>
      <PageHeader title="Mais" />
      <div className="mb-4 flex items-center gap-3 rounded-xl border bg-card p-3">
        <UserAvatar user={me} size="lg" />
        <div className="min-w-0">
          <p className="truncate font-medium">{me?.name}</p>
          <p className="truncate text-sm text-muted-foreground">{me?.email}</p>
        </div>
      </div>
      <section className="mb-4 space-y-2 rounded-xl border bg-card p-3">
        <h2 className="text-sm font-medium">Tema</h2>
        <ThemePicker className="flex w-full" classNames={{ option: 'flex-1' }} />
      </section>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card">
        {LINKS.map((l) => (
          <Row key={l.href} {...l} />
        ))}
        {viewAs === 'manager'
          ? [
              ...MANAGER_NAV.filter((m) => m.href !== '/gerente/membros' && m.href !== '/mais').map((m) => ({
                href: m.href,
                label: m.label,
                icon: m.icon,
              })),
              ...MANAGER_LINKS,
            ].map((l) => <Row key={l.href} {...l} />)
          : null}
      </ul>
      <div className="mt-4 flex flex-col gap-2">
        <Button
          variant="outline"
          onClick={() => {
            resetMock();
            toast.success('Dados do mock restaurados');
          }}
        >
          <RotateCcw /> Resetar dados do mock
        </Button>
        <SignOutButton />
      </div>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        <Link href="/terms-of-service" className="underline underline-offset-4">
          Termos de uso
        </Link>{' '}
        ·{' '}
        <Link href="/privacy-policy" className="underline underline-offset-4">
          Política de privacidade
        </Link>
      </p>
    </div>
  );
}
