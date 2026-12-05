import { Moon, Repeat, Sun } from 'lucide-react';
import { isStruck, markFor } from './shiftMarks';
import { format } from 'date-fns';
import type { ComponentProps } from 'react';
import { formatRange } from '@/lib/format';
import type { GroupColor, Period, Shift, ShiftKind, ShiftStatus } from '@/lib/types';
import { groupColorVars, PERIOD_LABEL, PERIOD_TONE, STATUS_LABEL, TONES } from '@/lib/ui/colors';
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
  /** Plantão que a pessoa passou adiante: chip apagado (tracejado, cinza) com mini-ícone de troca; só para exibir. */
  givenAway?: boolean;
  classNames?: Partial<Record<'root' | 'icon' | 'text' | 'mark', string>>;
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
  givenAway: boolean;
}

interface GroupVarsOptions {
  colorBy: 'period' | 'group';
  groupColor?: GroupColor;
  status: ShiftStatus;
  givenAway: boolean;
}
/** Cor do grupo: só quando pedida; folga aprovada (tom próprio) e plantão passado adiante (cinza) ficam sem ela. */
function chipGroupVars({ colorBy, groupColor, status, givenAway }: GroupVarsOptions) {
  return colorBy === 'group' && groupColor && status !== 'day_off' && !givenAway ? groupColorVars(groupColor) : null;
}

/** Resolve plantão/campos soltos em tudo o que a pílula precisa desenhar. */
function resolveChip(props: ShiftChipProps): ChipModel {
  const { shift, label = 'letter', defaultStart, colorBy = 'period', groupColor, givenAway = false } = props;
  const period = shift?.period ?? props.period ?? 'day';
  const status = shift?.status ?? props.status ?? 'scheduled';
  const kind = shift?.kind ?? props.kind ?? 'regular';
  return {
    period,
    status,
    kind,
    struck: isStruck(status),
    mark: givenAway ? null : markFor(status, kind),
    givenAway,
    text: chipText({ label, shift, defaultStart, period }),
    // Folga aprovada: tom próprio (`off`), sem a cor do grupo.
    gv: chipGroupVars({ colorBy, groupColor, status, givenAway }),
  };
}

const NO_CLASSES: NonNullable<ShiftChipProps['classNames']> = {};

const GIVEN_AWAY_CLASS = 'border-dashed border-muted-foreground/50 bg-transparent text-muted-foreground opacity-60';

interface ToneOptions {
  gv: boolean;
  givenAway: boolean;
  status: ShiftStatus;
  period: Period;
}
/** Classes de cor da pílula: apagada (passado adiante), cor do grupo (inline, sem classe) ou tom do período/folga. */
function toneClass({ gv, givenAway, status, period }: ToneOptions) {
  if (givenAway) return GIVEN_AWAY_CLASS;
  return gv ? undefined : TONES[status === 'day_off' ? 'off' : PERIOD_TONE[period]].soft;
}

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
    givenAway: _givenAway,
    /* eslint-enable @typescript-eslint/no-unused-vars -- fim do trecho de props não repassadas ao DOM */
    className,
    classNames = NO_CLASSES,
    style,
    ...props
  } = allProps;
  const { period: p, status, kind, struck, mark, text, gv, givenAway } = resolveChip(allProps);
  const Icon = p === 'day' ? Sun : Moon;
  const aria = givenAway ? `${ariaLabel(p, status, kind)} · Passado adiante` : ariaLabel(p, status, kind);
  return (
    <span
      data-slot="shift-chip"
      data-period={p}
      data-status={status}
      data-kind={kind}
      data-state={givenAway ? 'given-away' : undefined}
      role="img"
      aria-label={aria}
      title={aria}
      style={gv ? { backgroundColor: gv.soft, color: gv.fg, borderColor: 'transparent', ...style } : style}
      {...props}
      className={cn(
        'inline-flex h-[18px] min-w-0 items-center gap-0.5 rounded-full border px-1.5 text-[10px] leading-none font-semibold num',
        toneClass({ gv: !!gv, givenAway, status, period: p }),
        (struck || status === 'day_off') && 'opacity-70',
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
      {givenAway ? (
        <span
          data-slot="shift-chip-mark"
          className={cn(
            'ml-0.5 flex size-3 shrink-0 items-center justify-center rounded-full bg-muted-foreground text-background',
            classNames.mark,
          )}
        >
          <Repeat className="size-2" strokeWidth={3} aria-hidden />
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

export { ShiftPairChip, type ShiftPairChipProps } from './ShiftPairChip';
