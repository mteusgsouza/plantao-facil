import { BellRing } from 'lucide-react';
import type { ComponentProps } from 'react';
import { formatHour } from '@/lib/format';
import { hhmm, partsInTz, zonedTime, DEFAULT_TZ } from '@/lib/notifications/computeSendAt';
import type { NotificationPrefs, Shift } from '@/lib/types';
import { cn } from '@/lib/utils';
import { hm } from './prefs-utils';

export interface DayTimelineProps extends Omit<ComponentProps<'div'>, 'children'> {
  shift: Shift;
  remindAt: Date;
  prefs: NotificationPrefs;
  shifts: Shift[];
}

const H = 3_600_000;
type Band = { left: string; width: string };

/** Faixa [s, e] recortada à janela de 24h, em % da largura; `null` se fora da janela. */
function makeBand(winStart: number, s: number, e: number): Band | null {
  const winEnd = winStart + 24 * H;
  const a = Math.max(s, winStart);
  const b = Math.min(e, winEnd);
  const pct = (ms: number) => ((ms - winStart) / (winEnd - winStart)) * 100;
  return b > a ? { left: `${pct(a)}%`, width: `${pct(b) - pct(a)}%` } : null;
}

/** Faixas de sono que caem na janela (a janela pode cruzar a meia-noite). */
function sleepBands(winStart: Date, prefs: NotificationPrefs): Band[] {
  const out: Band[] = [];
  const qs = hhmm(prefs.quietStart);
  const qe = hhmm(prefs.quietEnd);
  if (qs === qe) return out;
  const p = partsInTz(winStart, DEFAULT_TZ);
  for (let off = -1; off <= 1; off++) {
    const b = makeBand(
      winStart.getTime(),
      zonedTime({ y: p.y, m: p.m, d: p.d + off }, qs, DEFAULT_TZ).getTime(),
      zonedTime({ y: p.y, m: p.m, d: p.d + off + (qs > qe ? 1 : 0) }, qe, DEFAULT_TZ).getTime(),
    );
    if (b) out.push(b);
  }
  return out;
}

function Legend() {
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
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
    </p>
  );
}

/** Linha do tempo de 24h: sono (faixa escura), plantões e o momento do aviso. */
export function DayTimeline({ shift, remindAt, prefs, shifts, className, ...props }: DayTimelineProps) {
  const winStart = new Date(Math.floor((remindAt.getTime() - 3 * H) / H) * H);
  const pct = (ms: number) => ((ms - winStart.getTime()) / (24 * H)) * 100;

  const shiftBands = shifts
    .filter((s) => s.status === 'scheduled' || s.status === 'swapped')
    .map((s) => ({ s, b: makeBand(winStart.getTime(), new Date(s.startsAt).getTime(), new Date(s.endsAt).getTime()) }))
    .filter((x) => x.b);
  const ticks = [0, 6, 12, 18, 24].map((k) => ({ k, label: hm(new Date(winStart.getTime() + k * H)) }));

  return (
    <div
      data-slot="day-timeline"
      role="img"
      aria-label={`Linha do tempo de 24 horas a partir de ${hm(winStart)}: aviso às ${hm(remindAt)}, plantão ${formatHour(shift.startsAt)}`}
      {...props}
      className={cn('mt-3', className)}
    >
      <div className="relative h-14 overflow-hidden rounded-lg border bg-muted/40">
        {sleepBands(winStart, prefs).map((b, i) => (
          <div key={i} className="absolute inset-y-0 bg-foreground/25" style={b} title="Sono" />
        ))}
        {shiftBands.map(({ s, b }) => (
          <div
            key={s.id}
            data-period={s.period}
            className={cn(
              'absolute top-6 bottom-1 rounded-md border opacity-90',
              s.period === 'day' ? 'tone-day' : 'tone-night',
            )}
            style={b!}
            title={`Plantão ${formatHour(s.startsAt)}–${formatHour(s.endsAt)}`}
          />
        ))}
        <div className="absolute inset-y-0 w-0.5 bg-primary" style={{ left: `${pct(remindAt.getTime())}%` }} />
        <div
          className="absolute top-0.5 -translate-x-1/2 rounded bg-primary px-1 text-[10px] font-semibold text-primary-foreground num"
          style={{ left: `clamp(1.5rem, ${pct(remindAt.getTime())}%, calc(100% - 1.5rem))` }}
        >
          <BellRing className="mr-0.5 inline size-2.5" aria-hidden />
          {hm(remindAt)}
        </div>
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted-foreground num">
        {ticks.map((t) => (
          <span key={t.k}>{t.label}</span>
        ))}
      </div>
      <Legend />
    </div>
  );
}
