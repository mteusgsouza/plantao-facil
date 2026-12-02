import { Moon, Sun } from 'lucide-react';
import type { ComponentProps } from 'react';
import type { GroupColor, Shift } from '@/lib/types';
import { groupColorVars, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { isStruck, markFor } from './shiftMarks';

type PairShift = Pick<Shift, 'period' | 'status' | 'kind'>;

export interface ShiftPairChipProps extends Omit<ComponentProps<'span'>, 'children'> {
  /** horas contínuas quando o par é uma emenda (só afeta o rótulo acessível; o selo visual é o DoubleBadge) */
  doubleHours?: number;
  shifts: PairShift[];
  colorBy?: 'period' | 'group';
  /** cor do grupo de cada plantão, na mesma ordem de `shifts` */
  groupColors?: GroupColor[];
  /** Texto compacto (ex. "24h") no lugar dos ícones — usado na célula do mês, onde sol+lua+selo não cabem. */
  compactLabel?: string;
  classNames?: Partial<Record<'root' | 'part' | 'mark' | 'label', string>>;
}

type GroupVars = ReturnType<typeof groupColorVars>;

/** Fundo do par: gradiente por período (padrão) ou pelas cores dos grupos. */
function pairBackground(gvDay: GroupVars | null, gvNight: GroupVars | null, byGroup: boolean) {
  if (byGroup && (gvDay || gvNight)) {
    const a = gvDay ?? gvNight!;
    const b = gvNight ?? a;
    return {
      backgroundImage: `linear-gradient(90deg, ${a.soft} 50%, ${b.soft} 50%)`,
      borderColor: 'transparent',
    };
  }
  return {
    backgroundImage: 'linear-gradient(90deg, var(--tone-day-soft) 50%, var(--tone-night-soft) 50%)',
    borderColor: 'var(--tone-night-border)',
  };
}

function PairPart({
  shift,
  gv,
  classNames,
}: {
  shift: PairShift;
  gv: GroupVars | null;
  classNames?: ShiftPairChipProps['classNames'];
}) {
  const p = shift.period;
  const Icon = p === 'day' ? Sun : Moon;
  const mark = markFor(shift.status, shift.kind);
  return (
    <span
      data-slot="shift-pair-part"
      data-period={p}
      className={cn(
        'flex items-center gap-px',
        (isStruck(shift.status) || shift.status === 'day_off') && 'opacity-60',
        classNames?.part,
      )}
    >
      <Icon
        className={cn('size-[11px]', !gv && (p === 'day' ? 'text-day-fg' : 'text-night-fg'))}
        style={gv ? { color: gv.strong } : undefined}
        aria-hidden
      />
      {mark ? (
        <span
          data-slot="shift-pair-mark"
          className={cn(
            'flex size-[9px] items-center justify-center rounded-full',
            TONES[mark.tone].solid,
            classNames?.mark,
          )}
        >
          <mark.Icon className="size-[6px]" strokeWidth={3.5} aria-hidden />
        </span>
      ) : null}
    </span>
  );
}

/** Chip combinado de plantões emendados (diurno + noturno no mesmo dia): dois ícones lado a lado. */
export function ShiftPairChip({
  shifts,
  colorBy = 'period',
  groupColors,
  doubleHours,
  compactLabel,
  className,
  classNames,
  style,
  ...props
}: ShiftPairChipProps) {
  const day = shifts.find((s) => s.period === 'day');
  const night = shifts.find((s) => s.period === 'night');
  const colorOf = (s: PairShift | undefined) => {
    const c = s ? groupColors?.[shifts.indexOf(s)] : undefined;
    return colorBy === 'group' && c ? groupColorVars(c) : null;
  };
  const gvDay = colorOf(day);
  const gvNight = colorOf(night);
  const aria = doubleHours ? `Diurno e noturno (${doubleHours}h seguidas)` : 'Diurno e noturno';
  return (
    <span
      data-slot="shift-pair-chip"
      role="img"
      aria-label={aria}
      title={aria}
      style={{ ...pairBackground(gvDay, gvNight, colorBy === 'group' && !!groupColors?.length), ...style }}
      {...props}
      className={cn(
        'inline-flex h-[18px] max-w-full items-center gap-1 rounded-full border px-1 leading-none',
        classNames?.root,
        className,
      )}
    >
      {compactLabel ? (
        <PairCompact label={compactLabel} shifts={shifts} classNames={classNames} />
      ) : (
        <>
          {day ? <PairPart shift={day} gv={gvDay} classNames={classNames} /> : null}
          {night ? <PairPart shift={night} gv={gvNight} classNames={classNames} /> : null}
        </>
      )}
    </span>
  );
}

/** Conteúdo compacto do par: rótulo (ex. "24h") + uma única marca de status, se houver. */
function PairCompact({
  label,
  shifts,
  classNames,
}: {
  label: string;
  shifts: PairShift[];
  classNames?: ShiftPairChipProps['classNames'];
}) {
  const mark = shifts.map((s) => markFor(s.status, s.kind)).find(Boolean);
  return (
    <>
      <span data-slot="shift-pair-label" className={cn('text-[10px] font-bold text-foreground num', classNames?.label)}>
        {label}
      </span>
      {mark ? (
        <span
          data-slot="shift-pair-mark"
          className={cn(
            'flex size-[9px] items-center justify-center rounded-full',
            TONES[mark.tone].solid,
            classNames?.mark,
          )}
        >
          <mark.Icon className="size-[6px]" strokeWidth={3.5} aria-hidden />
        </span>
      ) : null}
    </>
  );
}
