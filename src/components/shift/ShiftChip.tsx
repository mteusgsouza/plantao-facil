import { Ban, Moon, Plus, Repeat, Stethoscope, Sun } from 'lucide-react';
import { formatRange } from '@/lib/format';
import type { Period, Shift, ShiftKind, ShiftStatus } from '@/lib/types';
import { PERIOD_LABEL, PERIOD_TONE, STATUS_LABEL, TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

interface ShiftChipProps {
  /** Passe o plantão inteiro... */
  shift?: Pick<Shift, 'period' | 'status' | 'kind' | 'startsAt' | 'endsAt'>;
  /** ...ou os campos soltos. */
  period?: Period;
  status?: ShiftStatus;
  kind?: ShiftKind;
  /** 'time' = "07h–19h"; 'letter' = "D"/"N"; 'icon' = apenas ícone. Padrão: letter. */
  label?: 'time' | 'letter' | 'icon';
  className?: string;
}

/** Pílula compacta: cor por período (dia = âmbar / noite = índigo), ícone sol/lua e mini-ícone de status/kind. */
export function ShiftChip({ shift, period, status, kind, label = 'letter', className }: ShiftChipProps) {
  const p = shift?.period ?? period ?? 'day';
  const st = shift?.status ?? status ?? 'scheduled';
  const k = shift?.kind ?? kind ?? 'regular';
  const Icon = p === 'day' ? Sun : Moon;
  const struck = st === 'absent' || st === 'medical_leave' || st === 'cancelled';
  const Mark =
    st === 'swapped' ? Repeat : st === 'absent' ? Ban : st === 'medical_leave' ? Stethoscope : k === 'extra' ? Plus : null;
  const markTone = st === 'swapped' ? 'swapped' : st === 'absent' ? 'absent' : st === 'medical_leave' ? 'medical' : 'extra';
  const text =
    label === 'time' && shift ? formatRange(shift.startsAt, shift.endsAt) : label === 'letter' ? (p === 'day' ? 'D' : 'N') : null;
  const aria = `${PERIOD_LABEL[p]}${st !== 'scheduled' ? ` · ${STATUS_LABEL[st]}` : ''}${k === 'extra' ? ' · Extra' : ''}`;
  return (
    <span
      role="img"
      aria-label={aria}
      title={aria}
      className={cn(
        'num inline-flex h-[18px] min-w-0 items-center gap-0.5 rounded-full border px-1.5 text-[10px] font-semibold leading-none',
        TONES[PERIOD_TONE[p]].soft,
        struck && 'opacity-70',
        className,
      )}
    >
      <Icon className="size-3 shrink-0" aria-hidden />
      {text ? <span className={cn('truncate', struck && 'line-through')}>{text}</span> : null}
      {Mark ? (
        <span className={cn('ml-0.5 flex size-3 shrink-0 items-center justify-center rounded-full', TONES[markTone].solid)}>
          <Mark className="size-2" strokeWidth={3} aria-hidden />
        </span>
      ) : null}
    </span>
  );
}
