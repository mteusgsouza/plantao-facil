import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import type { PersonalEvent } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { dayLabel } from '@/lib/format';
import { eventTime } from './agenda-utils';
import { GoogleMark } from './GoogleMark';

export interface EventListProps extends React.ComponentProps<'div'> {
  days: Map<string, PersonalEvent[]>;
  today: string;
  onRemove: (id: string) => void;
}

export function EventList({ days, today, onRemove, className, ...props }: EventListProps) {
  return (
    <div data-slot="event-list" {...props} className={cn('space-y-4', className)}>
      {[...days.entries()].map(([k, list]) => (
        <section key={k} data-today={k === today || undefined}>
          <h3
            className={cn(
              'mb-1.5 text-xs font-semibold tracking-wide uppercase num',
              k === today ? 'text-primary' : 'text-muted-foreground',
            )}
          >
            {dayLabel(k + 'T12:00:00')}
            {k === today ? ' · hoje' : ''}
          </h3>
          <ul className="space-y-2">
            {list.map((e) => (
              <li key={e.id} className="flex items-center gap-3 rounded-xl border bg-card p-3">
                <span className={cn('h-10 w-1.5 shrink-0 rounded-full', TONES.personal.dot)} aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{e.title}</div>
                  <div className="text-sm text-muted-foreground num">{eventTime(e)}</div>
                </div>
                {e.source === 'google' ? (
                  <GoogleMark />
                ) : (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11"
                    aria-label={`Excluir ${e.title}`}
                    onClick={() => {
                      onRemove(e.id);
                      toast('Compromisso excluído');
                    }}
                  >
                    <Trash2 />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
