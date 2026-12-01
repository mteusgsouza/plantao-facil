import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface DayNightSplitProps extends React.ComponentProps<'section'> {
  day: number;
  night: number;
}

export function DayNightSplit({ day, night, className, ...props }: DayNightSplitProps) {
  const total = day + night;
  const dayPct = total ? Math.round((day / total) * 100) : 0;
  return (
    <section data-slot="day-night-split" {...props} className={cn('rounded-xl border bg-card p-3', className)}>
      <h3 className="mb-2 text-sm font-semibold">Diurno × noturno</h3>
      {total ? (
        <>
          <div
            className="flex h-3 overflow-hidden rounded-full bg-muted"
            role="img"
            aria-label={`${day} diurnos e ${night} noturnos`}
          >
            <div className={TONES.day.dot} style={{ width: `${dayPct}%` }} />
            <div className={TONES.night.dot} style={{ width: `${100 - dayPct}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-xs num">
            <span className={cn('font-medium', TONES.day.text)}>Diurnos: {day}</span>
            <span className={cn('font-medium', TONES.night.text)}>Noturnos: {night}</span>
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Sem plantões no período.</p>
      )}
    </section>
  );
}
