import { Ban, Moon, Plus, Repeat, Stethoscope, Sun } from 'lucide-react';
import { format } from 'date-fns';
import { formatRange } from '@/lib/format';
import type { GroupColor, Period, Shift, ShiftKind, ShiftStatus } from '@/lib/types';
import { groupColorVars, PERIOD_LABEL, PERIOD_TONE, STATUS_LABEL, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

interface ShiftChipProps {
  /** Passe o plantão inteiro... */
  shift?: Pick<Shift, 'period' | 'status' | 'kind' | 'startsAt' | 'endsAt'>;
  /** ...ou os campos soltos. */
  period?: Period;
  status?: ShiftStatus;
  kind?: ShiftKind;
  /** 'time' = "07h–19h"; 'letter' = "D"/"N"; 'icon' = apenas ícone. Padrão: letter. */
  label?: 'time' | 'letter' | 'icon' | 'cell';
  /** Só para label='cell': início padrão do período no grupo ('HH:mm'). O horário só aparece se o plantão começar em outra hora. */
  defaultStart?: string;
  /** 'period' (padrão): cor pelo turno. 'group': cor pelo grupo (`groupColor`); o ícone sol/lua marca o turno. */
  colorBy?: 'period' | 'group';
  groupColor?: GroupColor;
  className?: string;
}

/** Pílula compacta (label='cell': só ícone, + horário se fugir do padrão do grupo): cor por período (dia = âmbar / noite = índigo), ícone sol/lua e mini-ícone de status/kind. */
export function ShiftChip({ shift, period, status, kind, label = 'letter', defaultStart, colorBy = 'period', groupColor, className }: ShiftChipProps) {
  const p = shift?.period ?? period ?? 'day';
  const st = shift?.status ?? status ?? 'scheduled';
  const k = shift?.kind ?? kind ?? 'regular';
  const Icon = p === 'day' ? Sun : Moon;
  const struck = st === 'absent' || st === 'medical_leave' || st === 'cancelled';
  const Mark =
    st === 'swapped' ? Repeat : st === 'absent' ? Ban : st === 'medical_leave' ? Stethoscope : k === 'extra' ? Plus : null;
  const markTone = st === 'swapped' ? 'swapped' : st === 'absent' ? 'absent' : st === 'medical_leave' ? 'medical' : 'extra';
  const odd = label === 'cell' && !!shift && !!defaultStart && format(shift.startsAt, 'HH:mm') !== defaultStart;
  const text =
    (label === 'time' || odd) && shift ? formatRange(shift.startsAt, shift.endsAt) : label === 'letter' ? (p === 'day' ? 'D' : 'N') : null;
  const gv = colorBy === 'group' && groupColor ? groupColorVars(groupColor) : null;
  const aria = `${PERIOD_LABEL[p]}${st !== 'scheduled' ? ` · ${STATUS_LABEL[st]}` : ''}${k === 'extra' ? ' · Extra' : ''}`;
  return (
    <span
      role="img"
      aria-label={aria}
      title={aria}
      className={cn(
        'num inline-flex h-[18px] min-w-0 items-center gap-0.5 rounded-full border px-1.5 text-[10px] font-semibold leading-none',
        !gv && TONES[PERIOD_TONE[p]].soft,
        struck && 'opacity-70',
        className,
      )}
      style={gv ? { backgroundColor: gv.soft, color: gv.fg, borderColor: 'transparent' } : undefined}
    >
      <Icon className="size-3 shrink-0" style={gv ? { color: gv.strong } : undefined} aria-hidden />
      {text ? <span className={cn('truncate', struck && 'line-through')}>{text}</span> : null}
      {Mark ? (
        <span className={cn('ml-0.5 flex size-3 shrink-0 items-center justify-center rounded-full', TONES[markTone].solid)}>
          <Mark className="size-2" strokeWidth={3} aria-hidden />
        </span>
      ) : null}
    </span>
  );
}

const MARK = { swapped: Repeat, absent: Ban, medical_leave: Stethoscope } as const;

/** Chip combinado para dobra (diurno + noturno no mesmo dia): dois ícones lado a lado. */
export function ShiftPairChip({ shifts, colorBy = 'period', groupColors, doubleHours, className }: { /** horas contínuas quando o par é uma dobra (só afeta o rótulo acessível; o selo visual é o DoubleBadge) */ doubleHours?: number; shifts: Pick<Shift, 'period' | 'status' | 'kind'>[]; colorBy?: 'period' | 'group'; /** cor do grupo de cada plantão, na mesma ordem de `shifts` */ groupColors?: GroupColor[]; className?: string }) {
  const day = shifts.find((s) => s.period === 'day');
  const night = shifts.find((s) => s.period === 'night');
  const colorOf = (s: typeof day) => {
    const i = s ? shifts.indexOf(s) : -1;
    return colorBy === 'group' && groupColors?.[i] ? groupColorVars(groupColors[i]) : null;
  };
  const part = (s: typeof day, p: Period) => {
    if (!s) return null;
    const gv = colorOf(s);
    const Icon = p === 'day' ? Sun : Moon;
    const struck = s.status === 'absent' || s.status === 'medical_leave' || s.status === 'cancelled';
    const M = s.status in MARK ? MARK[s.status as keyof typeof MARK] : s.kind === 'extra' ? Plus : null;
    const mt = s.status === 'swapped' ? 'swapped' : s.status === 'absent' ? 'absent' : s.status === 'medical_leave' ? 'medical' : 'extra';
    return (
      <span key={p} className={cn('flex items-center gap-px', struck && 'opacity-60')}>
        <Icon className={cn('size-[11px]', !gv && (p === 'day' ? 'text-day-fg' : 'text-night-fg'))} style={gv ? { color: gv.strong } : undefined} aria-hidden />
        {M ? (
          <span className={cn('flex size-[9px] items-center justify-center rounded-full', TONES[mt].solid)}>
            <M className="size-[6px]" strokeWidth={3.5} aria-hidden />
          </span>
        ) : null}
      </span>
    );
  };
  const aria = doubleHours ? `Diurno e noturno (dobra de ${doubleHours}h)` : 'Diurno e noturno';
  return (
    <span
      role="img"
      aria-label={aria}
      title={aria}
      className={cn('inline-flex h-[18px] max-w-full items-center gap-1 rounded-full border px-1 leading-none', className)}
      style={
        colorBy === 'group' && groupColors?.length
          ? (() => {
              const a = colorOf(day) ?? colorOf(night);
              const b = colorOf(night) ?? a;
              return { backgroundImage: `linear-gradient(90deg, ${a!.soft} 50%, ${b!.soft} 50%)`, borderColor: 'transparent' };
            })()
          : { backgroundImage: 'linear-gradient(90deg, var(--tone-day-soft) 50%, var(--tone-night-soft) 50%)', borderColor: 'var(--tone-night-border)' }
      }
    >
      {part(day, 'day')}
      {part(night, 'night')}
    </span>
  );
}
