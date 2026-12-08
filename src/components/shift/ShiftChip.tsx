import { Moon, Repeat, Sun } from 'lucide-react';
import { isStruck, markFor } from './shiftMarks';
import type { ComponentProps } from 'react';
import { isFullDayShift, shiftTimeLabel, shiftTurnLabel } from '@/lib/schedule/shiftTurn';
import { FullDayChip } from './FullDayChip';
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
  /** 'time' = "07h–19h"; 'letter' = "D"/"N"; 'icon' e 'cell' = só ícone (+ marca). Padrão: letter. */
  label?: 'time' | 'letter' | 'icon' | 'cell';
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
  period: Period;
}
/** Texto da pílula: horário ("07h–19h"), letra (D/N) ou nada. Na célula do mês só ícones: o horário fica na lista e no painel do dia. */
function chipText({ label, shift, period }: TextOptions): string | null {
  if (shift && label === 'time') return shiftTimeLabel(shift);
  if (label === 'letter') return shift && isFullDayShift(shift) ? '24h' : period === 'day' ? 'D' : 'N';
  return null;
}

const ariaLabel = (turn: string, st: ShiftStatus, k: ShiftKind) =>
  `${turn}${st !== 'scheduled' ? ` · ${STATUS_LABEL[st]}` : ''}${k === 'extra' ? ' · Extra' : ''}`;

/** Rótulo acessível: turno (ou "24h"), status, extra e "Passado adiante". */
function chipAria(props: ShiftChipProps, m: Pick<ChipModel, 'period' | 'status' | 'kind' | 'givenAway'>) {
  const turn = props.shift ? shiftTurnLabel(props.shift) : PERIOD_LABEL[m.period];
  return `${ariaLabel(turn, m.status, m.kind)}${m.givenAway ? ' · Passado adiante' : ''}`;
}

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
  const { shift, label = 'letter', colorBy = 'period', groupColor, givenAway = false } = props;
  const period = shift?.period ?? props.period ?? 'day';
  const status = shift?.status ?? props.status ?? 'scheduled';
  const kind = shift?.kind ?? props.kind ?? 'regular';
  const mark = givenAway ? null : markFor(status, kind);
  return {
    period,
    status,
    kind,
    struck: isStruck(status),
    mark,
    givenAway,
    text: chipText({ label, shift, period }),
    // Folga aprovada: tom próprio (`off`), sem a cor do grupo.
    gv: chipGroupVars({ colorBy, groupColor, status, givenAway }),
  };
}

/** Plantão de 24h ou mais em célula/ícone: usa o selo "24h" em vez do ícone sol/lua. */
const isCompactFullDay = (p: ShiftChipProps) =>
  !!p.shift && isFullDayShift(p.shift) && (p.label === 'cell' || p.label === 'icon');

function fullDayProps(p: ShiftChipProps, aria: string) {
  return {
    shift: p.shift!,
    colorBy: p.colorBy,
    groupColor: p.groupColor,
    classNames: p.classNames,
    className: p.className,
    style: p.style,
    role: 'img' as const,
    'aria-label': aria,
    title: aria,
    'data-status': p.shift!.status,
    'data-kind': p.shift!.kind,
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

/** Pílula compacta (label='cell': só ícone e marca): cor por período (dia = âmbar / noite = índigo), ícone sol/lua e mini-ícone de status/kind. */
export function ShiftChip(allProps: ShiftChipProps) {
  const {
    /* eslint-disable @typescript-eslint/no-unused-vars -- campos consumidos por resolveChip; não devem ir ao DOM */
    shift: _shift,
    period: _period,
    status: _status,
    kind: _kind,
    label: _label,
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
  const aria = chipAria(allProps, { period: p, status, kind, givenAway });
  if (isCompactFullDay(allProps) && !givenAway) return <FullDayChip {...fullDayProps(allProps, aria)} {...props} />;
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
        'inline-flex h-[18px] max-w-full min-w-0 items-center gap-0.5 rounded-full border px-1.5 text-[10px] leading-none font-semibold num',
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
