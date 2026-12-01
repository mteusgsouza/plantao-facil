import { BellRing } from 'lucide-react';
import type { ComponentProps } from 'react';
import { DayTimeline, type TimelineBand } from '@/components/common/DayTimeline';
import { formatHour } from '@/lib/format';
import { hhmm, partsInTz, zonedTime, DEFAULT_TZ } from '@/lib/notifications/computeSendAt';
import type { NotificationPrefs, Shift } from '@/lib/types';
import { hm } from './prefs-utils';

export interface ReminderTimelineProps extends Omit<ComponentProps<'div'>, 'children'> {
  shift: Shift;
  remindAt: Date;
  prefs: NotificationPrefs;
  shifts: Shift[];
}

const H = 3_600_000;

/** Faixas de sono que caem na janela (a janela pode cruzar a meia-noite). */
function sleepBands(winStart: Date, prefs: NotificationPrefs): TimelineBand[] {
  const qs = hhmm(prefs.quietStart);
  const qe = hhmm(prefs.quietEnd);
  if (qs === qe) return [];
  const p = partsInTz(winStart, DEFAULT_TZ);
  return [-1, 0, 1].map((off) => ({
    id: `sleep${off}`,
    tone: 'muted' as const,
    label: 'Sono',
    start: zonedTime({ y: p.y, m: p.m, d: p.d + off }, qs, DEFAULT_TZ).getTime(),
    end: zonedTime({ y: p.y, m: p.m, d: p.d + off + (qs > qe ? 1 : 0) }, qe, DEFAULT_TZ).getTime(),
  }));
}

function Legend() {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="flex items-center gap-1">
        <span className="size-2.5 rounded-sm bg-foreground/25" /> sono
      </span>
      <span className="flex items-center gap-1">
        <span className="size-2.5 rounded-sm bg-day" /> diurno
      </span>
      <span className="flex items-center gap-1">
        <span className="size-2.5 rounded-sm bg-night" /> noturno
      </span>
      <span className="flex items-center gap-1">
        <span className="h-2.5 w-0.5 bg-primary" /> aviso
      </span>
    </span>
  );
}

/** Linha do tempo de 24h do lembrete: sono, plantões e o momento do aviso. */
export function ReminderTimeline({ shift, remindAt, prefs, shifts, ...props }: ReminderTimelineProps) {
  const winStart = new Date(Math.floor((remindAt.getTime() - 3 * H) / H) * H);
  const shiftBands: TimelineBand[] = shifts
    .filter((s) => s.status === 'scheduled' || s.status === 'swapped')
    .map((s) => ({
      id: s.id,
      tone: s.period,
      lane: 'inset' as const,
      label: `Plantão ${formatHour(s.startsAt)}–${formatHour(s.endsAt)}`,
      start: new Date(s.startsAt).getTime(),
      end: new Date(s.endsAt).getTime(),
    }));
  return (
    <DayTimeline
      start={winStart}
      bands={[...sleepBands(winStart, prefs), ...shiftBands]}
      markers={[
        {
          at: remindAt,
          label: (
            <>
              <BellRing className="mr-0.5 inline size-2.5" aria-hidden />
              {hm(remindAt)}
            </>
          ),
        },
      ]}
      formatTick={hm}
      legend={<Legend />}
      ariaLabel={`Linha do tempo de 24 horas a partir de ${hm(winStart)}: aviso às ${hm(remindAt)}, plantão ${formatHour(shift.startsAt)}`}
      {...props}
    />
  );
}
