import { Ban, Moon, Plus, Repeat, Stethoscope, Sun, type LucideIcon } from 'lucide-react';
import { format } from 'date-fns';
import type { ComponentProps } from 'react';
import { formatRange } from '@/lib/format';
import type { GroupColor, Period, Shift, ShiftKind, ShiftStatus } from '@/lib/types';
import { groupColorVars, PERIOD_LABEL, PERIOD_TONE, STATUS_LABEL, TONES, type Tone } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

type ChipShift = Pick<Shift, 'period' | 'status' | 'kind' | 'startsAt' | 'endsAt'>;

export interface ShiftChipProps extends Omit<ComponentProps<'span'>, 'children'> {
  /** Passe o plantão inteiro... */
  shift?: ChipShift;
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
  classNames?: Partial<Record<'root' | 'icon' | 'text' | 'mark', string>>;
}

const MARK_ICON = { swapped: Repeat, absent: Ban, medical_leave: Stethoscope } as const;
const MARK_TONE = { swapped: 'swapped', absent: 'absent', medical_leave: 'medical' } as const;
type MarkStatus = keyof typeof MARK_ICON;

const isStruck = (st: ShiftStatus) => st === 'absent' || st === 'medical_leave' || st === 'cancelled';

/** Mini-ícone de status/kind (troca, falta, atestado ou extra); null para plantão regular agendado. */
function markFor(status: ShiftStatus, kind: ShiftKind): { Icon: LucideIcon; tone: Tone } | null {
  if (status in MARK_ICON) return { Icon: MARK_ICON[status as MarkStatus], tone: MARK_TONE[status as MarkStatus] };
  return kind === 'extra' ? { Icon: Plus, tone: 'extra' } : null;
}

interface TextOptions {
  label: NonNullable<ShiftChipProps['label']>;
  shift?: ChipShift;
  defaultStart?: string;
  period: Period;
}
/** Texto da pílula: horário ("07h–19h"), letra (D/N) ou nada. */
function chipText({ label, shift, defaultStart, period }: TextOptions): string | null {
  const odd = label === 'cell' && !!shift && !!defaultStart && format(shift.startsAt, 'HH:mm') !== defaultStart;
  if (shift && (label === 'time' || odd)) return formatRange(shift.startsAt, shift.endsAt);
  if (label === 'letter') return period === 'day' ? 'D' : 'N';
  return null;
}

const ariaLabel = (p: Period, st: ShiftStatus, k: ShiftKind) =>
  `${PERIOD_LABEL[p]}${st !== 'scheduled' ? ` · ${STATUS_LABEL[st]}` : ''}${k === 'extra' ? ' · Extra' : ''}`;

interface ChipModel {
  period: Period;
  status: ShiftStatus;
  kind: ShiftKind;
  struck: boolean;
  mark: ReturnType<typeof markFor>;
  text: string | null;
  gv: ReturnType<typeof groupColorVars> | null;
}

/** Resolve plantão/campos soltos em tudo o que a pílula precisa desenhar. */
function resolveChip(props: ShiftChipProps): ChipModel {
  const { shift, label = 'letter', defaultStart, colorBy = 'period', groupColor } = props;
  const period = shift?.period ?? props.period ?? 'day';
  const status = shift?.status ?? props.status ?? 'scheduled';
  const kind = shift?.kind ?? props.kind ?? 'regular';
  return {
    period,
    status,
    kind,
    struck: isStruck(status),
    mark: markFor(status, kind),
    text: chipText({ label, shift, defaultStart, period }),
    gv: colorBy === 'group' && groupColor ? groupColorVars(groupColor) : null,
  };
}

const NO_CLASSES: NonNullable<ShiftChipProps['classNames']> = {};

/** Pílula compacta (label='cell': só ícone, + horário se fugir do padrão do grupo): cor por período (dia = âmbar / noite = índigo), ícone sol/lua e mini-ícone de status/kind. */
export function ShiftChip(allProps: ShiftChipProps) {
  const {
    /* eslint-disable @typescript-eslint/no-unused-vars -- campos consumidos por resolveChip; não devem ir ao DOM */
    shift: _shift,
    period: _period,
    status: _status,
    kind: _kind,
    label: _label,
    defaultStart: _defaultStart,
    colorBy: _colorBy,
    groupColor: _groupColor,
    /* eslint-enable @typescript-eslint/no-unused-vars -- fim do trecho de props não repassadas ao DOM */
    className,
    classNames = NO_CLASSES,
    style,
    ...props
  } = allProps;
  const { period: p, status, kind, struck, mark, text, gv } = resolveChip(allProps);
  const Icon = p === 'day' ? Sun : Moon;
  const aria = ariaLabel(p, status, kind);
  return (
    <span
      data-slot="shift-chip"
      data-period={p}
      data-status={status}
      data-kind={kind}
      role="img"
      aria-label={aria}
      title={aria}
      style={gv ? { backgroundColor: gv.soft, color: gv.fg, borderColor: 'transparent', ...style } : style}
      {...props}
      className={cn(
        'inline-flex h-[18px] min-w-0 items-center gap-0.5 rounded-full border px-1.5 text-[10px] leading-none font-semibold num',
        !gv && TONES[PERIOD_TONE[p]].soft,
        struck && 'opacity-70',
        classNames.root,
        className,
      )}
    >
      <Icon
        data-slot="shift-chip-icon"
        className={cn('size-3 shrink-0', classNames.icon)}
        style={gv ? { color: gv.strong } : undefined}
        aria-hidden
      />
      {text ? (
        <span data-slot="shift-chip-text" className={cn('truncate', struck && 'line-through', classNames.text)}>
          {text}
        </span>
      ) : null}
      {mark ? (
        <span
          data-slot="shift-chip-mark"
          className={cn(
            'ml-0.5 flex size-3 shrink-0 items-center justify-center rounded-full',
            TONES[mark.tone].solid,
            classNames.mark,
          )}
        >
          <mark.Icon className="size-2" strokeWidth={3} aria-hidden />
        </span>
      ) : null}
    </span>
  );
}

type PairShift = Pick<Shift, 'period' | 'status' | 'kind'>;

export interface ShiftPairChipProps extends Omit<ComponentProps<'span'>, 'children'> {
  /** horas contínuas quando o par é uma dobra (só afeta o rótulo acessível; o selo visual é o DoubleBadge) */
  doubleHours?: number;
  shifts: PairShift[];
  colorBy?: 'period' | 'group';
  /** cor do grupo de cada plantão, na mesma ordem de `shifts` */
  groupColors?: GroupColor[];
  classNames?: Partial<Record<'root' | 'part' | 'mark', string>>;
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
      className={cn('flex items-center gap-px', isStruck(shift.status) && 'opacity-60', classNames?.part)}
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

/** Chip combinado para dobra (diurno + noturno no mesmo dia): dois ícones lado a lado. */
export function ShiftPairChip({
  shifts,
  colorBy = 'period',
  groupColors,
  doubleHours,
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
  const aria = doubleHours ? `Diurno e noturno (dobra de ${doubleHours}h)` : 'Diurno e noturno';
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
      {day ? <PairPart shift={day} gv={gvDay} classNames={classNames} /> : null}
      {night ? <PairPart shift={night} gv={gvNight} classNames={classNames} /> : null}
    </span>
  );
}
