import {
  Bell,
  CalendarClock,
  CalendarOff,
  HandHelping,
  Repeat,
  Stethoscope,
  UserCheck,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import type { ComponentProps } from 'react';
import { formatRelative } from '@/lib/format';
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
  leave_request: { icon: CalendarOff, tone: 'off' },
  leave_decision: { icon: CalendarOff, tone: 'off' },
  extra_offer: { icon: HandHelping, tone: 'extra' },
  extra_offer_decision: { icon: HandHelping, tone: 'extra' },
  pattern_request: { icon: CalendarClock, tone: 'day' },
  pattern_decision: { icon: CalendarClock, tone: 'day' },
};

export interface NotificationItemProps extends Omit<ComponentProps<'li'>, 'children'> {
  notification: AppNotification;
  now: Date;
  onOpen: (n: AppNotification) => void;
}

/** Item da lista de notificações (clicável; destaca as não lidas). */
export function NotificationItem({ notification: n, now, onOpen, className, ...props }: NotificationItemProps) {
  const { icon: Icon, tone } = ICON[n.type] ?? { icon: Bell, tone: 'personal' as Tone };
  return (
    <li data-slot="notification-item" data-read={n.read} {...props} className={className}>
      <button
        type="button"
        onClick={() => onOpen(n)}
        className={cn(
          'flex min-h-14 w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring',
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
          <span className="mt-1 block text-xs text-muted-foreground num">{formatRelative(n.sendAt, now)}</span>
        </span>
      </button>
    </li>
  );
}
