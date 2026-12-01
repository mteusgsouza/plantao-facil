'use client';

import { useRouter } from 'next/navigation';
import { useMemo, type ComponentProps } from 'react';
import { isSameDay, subDays } from 'date-fns';
import { BellOff, CheckCheck, Settings } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { Button, buttonVariants } from '@/components/ui/button';
import { useMockStore } from '@/lib/mock/store';
import type { AppNotification } from '@/lib/types';
import { cn } from '@/lib/utils';
import { NotificationItem } from './NotificationItem';

/** Notificações já enviadas do usuário, agrupadas em Hoje / Ontem / Anteriores. */
function groupNotifications(all: AppNotification[], userId: string, now: Date) {
  const mine = all
    .filter((n) => n.userId === userId && new Date(n.sendAt).getTime() <= now.getTime())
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
}

export function NotificationCenter({ className, ...props }: ComponentProps<'div'>) {
  const router = useRouter();
  const { hydrated, state, now, currentUserId, markNotificationRead, markAllNotificationsRead } = useMockStore();

  const { groups, unread } = useMemo(
    () => groupNotifications(state.notifications, currentUserId, now),
    [state.notifications, currentUserId, now],
  );

  if (!hydrated) return <PageSkeleton />;

  function open(n: AppNotification) {
    if (!n.read) markNotificationRead(n.id);
    if (n.link) router.push(n.link);
  }

  return (
    <div data-slot="notification-center" {...props} className={cn(className)}>
      <PageHeader
        title="Notificações"
        subtitle={unread ? `${unread} não ${unread === 1 ? 'lida' : 'lidas'}` : 'Tudo em dia'}
        action={
          <>
            <Link
              href="/notificacoes/preferencias"
              aria-label="Preferências de notificação"
              className={cn(buttonVariants({ variant: 'outline' }), 'size-11')}
            >
              <Settings />
            </Link>
            <Button
              variant="outline"
              className="h-11"
              disabled={unread === 0}
              onClick={() => markAllNotificationsRead()}
            >
              <CheckCheck /> <span className="hidden sm:inline">Marcar todas como lidas</span>
              <span className="sm:hidden">Ler todas</span>
            </Button>
          </>
        }
      />
      {groups.length === 0 ? (
        <EmptyState
          icon={BellOff}
          title="Nenhuma notificação"
          description="Avisos de plantões, trocas e extras aparecem aqui."
          action={
            <Link href="/notificacoes/preferencias" className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}>
              Ajustar preferências
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g.title} aria-label={g.title}>
              <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{g.title}</h2>
              <ul className="space-y-2">
                {g.items.map((n) => (
                  <NotificationItem key={n.id} notification={n} now={now} onOpen={open} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
