'use client';

import { useRouter } from 'next/navigation';
import { useMemo } from 'react';
import { isSameDay, subDays } from 'date-fns';
import { Bell, BellOff, CalendarClock, CheckCheck, Repeat, Settings, Stethoscope, UserPlus, UserCheck, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/views/manager/ManagerGate';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatRelative } from '@/lib/format';
import { useMockStore } from '@/lib/mock/store';
import type { AppNotification, NotificationType } from '@/lib/types';
import { TONES, type Tone } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

const ICON: Record<NotificationType, { icon: LucideIcon; tone: Tone }> = {
  shift_reminder: { icon: CalendarClock, tone: 'day' },
  swap_request: { icon: Repeat, tone: 'swapped' },
  swap_response: { icon: Repeat, tone: 'swapped' },
  extra_invite: { icon: UserPlus, tone: 'extra' },
  extra_response: { icon: UserCheck, tone: 'extra' },
  absence: { icon: Stethoscope, tone: 'absent' },
};

export function NotificationCenter() {
  const router = useRouter();
  const { hydrated, state, now, currentUserId, markNotificationRead, markAllNotificationsRead } = useMockStore();

  const { groups, unread } = useMemo(() => {
    const mine = state.notifications
      .filter((n) => n.userId === currentUserId && new Date(n.sendAt).getTime() <= now.getTime())
      .sort((a, b) => b.sendAt.localeCompare(a.sendAt) || (a.id < b.id ? 1 : -1));
    const yesterday = subDays(now, 1);
    const today: AppNotification[] = [];
    const yest: AppNotification[] = [];
    const older: AppNotification[] = [];
    for (const n of mine) {
      const d = new Date(n.sendAt);
      (isSameDay(d, now) ? today : isSameDay(d, yesterday) ? yest : older).push(n);
    }
    return {
      groups: [
        { title: 'Hoje', items: today },
        { title: 'Ontem', items: yest },
        { title: 'Anteriores', items: older },
      ].filter((g) => g.items.length > 0),
      unread: mine.filter((n) => !n.read).length,
    };
  }, [state.notifications, currentUserId, now]);

  if (!hydrated) return <PageSkeleton />;

  function open(n: AppNotification) {
    if (!n.read) markNotificationRead(n.id);
    if (n.link) router.push(n.link);
  }

  return (
    <div>
      <PageHeader
        title="Notificações"
        subtitle={unread ? `${unread} não ${unread === 1 ? 'lida' : 'lidas'}` : 'Tudo em dia'}
        action={
          <>
            <Link href="/notificacoes/preferencias" aria-label="Preferências de notificação" className={cn(buttonVariants({ variant: 'outline' }), 'size-11')}>
              <Settings />
            </Link>
            <Button variant="outline" className="h-11" disabled={unread === 0} onClick={() => markAllNotificationsRead()}>
              <CheckCheck /> <span className="hidden sm:inline">Marcar todas como lidas</span><span className="sm:hidden">Ler todas</span>
            </Button>
          </>
        }
      />
      {groups.length === 0 ? (
        <EmptyState
          icon={BellOff}
          title="Nenhuma notificação"
          description="Avisos de plantões, trocas e extras aparecem aqui."
          action={<Link href="/notificacoes/preferencias" className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}>Ajustar preferências</Link>}
        />
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g.title} aria-label={g.title}>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.title}</h2>
              <ul className="space-y-2">
                {g.items.map((n) => {
                  const { icon: Icon, tone } = ICON[n.type] ?? { icon: Bell, tone: 'personal' as Tone };
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => open(n)}
                        className={cn(
                          'flex min-h-14 w-full items-start gap-3 rounded-xl border p-3 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring',
                          n.read ? 'bg-card' : 'border-primary/40 bg-accent',
                        )}
                      >
                        <span className={cn('mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full', TONES[tone].soft)}>
                          <Icon className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start gap-2">
                            <span className={cn('flex-1 text-sm', n.read ? 'font-medium' : 'font-semibold')}>{n.title}</span>
                            {!n.read ? <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="Não lida" /> : null}
                          </span>
                          <span className="mt-0.5 block text-sm text-muted-foreground">{n.body}</span>
                          <span className="num mt-1 block text-xs text-muted-foreground">{formatRelative(n.sendAt, now)}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
