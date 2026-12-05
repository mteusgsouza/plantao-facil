import { AgendaList } from '@/components/calendar/AgendaList';
import { GivenAwayCard } from '@/components/shift/GivenAwayCard';
import { ShiftCard } from '@/components/shift/ShiftCard';
import { formatHour } from '@/lib/format';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import type { CalendarItem } from './myCalendarData';

export interface MyCalendarListProps extends React.ComponentProps<'div'> {
  items: CalendarItem[];
  today: Date;
}

const itemDate = (it: CalendarItem) =>
  it.kind === 'shift' ? it.shift.startsAt : it.kind === 'given' ? it.given.shift.startsAt : it.event.startsAt;
const itemKey = (it: CalendarItem) =>
  it.kind === 'shift' ? it.shift.id : it.kind === 'given' ? `given-${it.given.shift.id}` : it.event.id;

/** Lista dos próximos 30 dias (plantões + compromissos). */
export function MyCalendarList({ items, today, className, ...props }: MyCalendarListProps) {
  return (
    <div data-slot="my-calendar-list" {...props} className={className}>
      <AgendaList<CalendarItem>
        items={items}
        getDate={itemDate}
        getKey={itemKey}
        today={today}
        empty={
          <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            Nenhum plantão nos próximos 30 dias.
          </div>
        }
        renderItem={(it) =>
          it.kind === 'shift' ? (
            <ShiftCard shift={it.shift} href={`/plantao/${it.shift.id}`} showCoworkers />
          ) : it.kind === 'given' ? (
            <GivenAwayCard given={it.given} />
          ) : (
            <div className={cn('flex items-center gap-3 rounded-xl border p-3 text-sm', TONES.personal.soft)}>
              <span className={cn('size-2.5 shrink-0 rounded-full', TONES.personal.dot)} aria-hidden />
              <span className="min-w-0 flex-1 truncate font-medium">{it.event.title}</span>
              <span className="text-xs num">{it.event.allDay ? 'dia todo' : formatHour(it.event.startsAt)}</span>
            </div>
          )
        }
      />
    </div>
  );
}
