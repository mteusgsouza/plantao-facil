import { Ban, CalendarCheck, CalendarClock, CalendarOff, Clock, Plus, Repeat, Stethoscope } from 'lucide-react';
import { StatTile } from '@/components/common/StatTile';
import type { monthlyStats } from '@/lib/mock/selectors';
import { cn } from '@/lib/utils';

export interface MonthStatsGridProps extends React.ComponentProps<'div'> {
  stats: ReturnType<typeof monthlyStats>;
}

export function MonthStatsGrid({ stats, className, ...props }: MonthStatsGridProps) {
  return (
    <div data-slot="month-stats-grid" {...props} className={cn('grid grid-cols-2 gap-2 sm:grid-cols-4', className)}>
      <StatTile label="Previstos" value={stats.scheduled} icon={CalendarClock} />
      <StatTile label="Realizados" value={stats.done} icon={CalendarCheck} hint={`${stats.doneHours} h`} />
      <StatTile label="Horas" value={stats.hours} icon={Clock} hint="previstas" />
      <StatTile label="Extras" value={stats.extras} icon={Plus} tone={stats.extras ? 'extra' : undefined} />
      <StatTile
        label="Trocas cedidas"
        value={stats.swapsGiven}
        icon={Repeat}
        tone={stats.swapsGiven ? 'swapped' : undefined}
      />
      <StatTile
        label="Trocas recebidas"
        value={stats.swapsReceived}
        icon={Repeat}
        tone={stats.swapsReceived ? 'swapped' : undefined}
      />
      <StatTile label="Faltas" value={stats.absences} icon={Ban} tone={stats.absences ? 'absent' : undefined} />
      <StatTile
        label="Atestados"
        value={stats.medicalCertificates}
        icon={Stethoscope}
        tone={stats.medicalCertificates ? 'medical' : undefined}
      />
      <StatTile label="Folgas" value={stats.daysOff} icon={CalendarOff} tone={stats.daysOff ? 'off' : undefined} />
    </div>
  );
}
