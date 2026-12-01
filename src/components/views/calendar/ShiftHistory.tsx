import { format, parseISO } from 'date-fns';
import { Ban, Paperclip, Plus, Repeat, Stethoscope } from 'lucide-react';
import type { Absence, Shift, User } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

function AbsenceItem({ absence }: { absence: Absence }) {
  const isAbsence = absence.type === 'absence';
  const Icon = isAbsence ? Ban : Stethoscope;
  return (
    <li className={cn('flex flex-col gap-1', isAbsence ? TONES.absent.text : TONES.medical.text)}>
      <span className="flex items-center gap-2 font-medium">
        <Icon className="size-4 shrink-0" aria-hidden />
        {isAbsence ? 'Falta' : 'Atestado'} registrado em{' '}
        <span className="num">{format(parseISO(absence.createdAt), 'dd/MM')}</span>
      </span>
      {absence.note ? <span className="pl-6 text-muted-foreground">“{absence.note}”</span> : null}
      {absence.attachmentName ? (
        <span className="flex items-center gap-1.5 pl-6 text-muted-foreground">
          <Paperclip className="size-3.5" aria-hidden /> {absence.attachmentName}
        </span>
      ) : null}
    </li>
  );
}

export interface ShiftHistoryProps extends React.ComponentProps<'section'> {
  shift: Shift;
  original?: User;
  currentUserId: string;
  swappedOn?: string;
  absence?: Absence;
}

/** Histórico do plantão (troca, extra, falta/atestado). Não renderiza nada se não houver eventos. */
export function ShiftHistory({
  shift,
  original,
  currentUserId,
  swappedOn,
  absence,
  className,
  ...props
}: ShiftHistoryProps) {
  if (!original && shift.kind !== 'extra' && !absence) return null;
  return (
    <section data-slot="shift-history" {...props} className={cn('rounded-xl border bg-card p-4', className)}>
      <h2 className="mb-2 font-display text-base font-semibold">Histórico</h2>
      <ul className="flex flex-col gap-2 text-sm">
        {original ? (
          <li className={cn('flex items-center gap-2', TONES.swapped.text)}>
            <Repeat className="size-4 shrink-0" aria-hidden />
            Originalmente de {original.id === currentUserId ? 'você' : original.name}
            {swappedOn ? <span className="num"> · trocado em {swappedOn}</span> : null}
          </li>
        ) : null}
        {shift.kind === 'extra' ? (
          <li className={cn('flex items-center gap-2', TONES.extra.text)}>
            <Plus className="size-4 shrink-0" aria-hidden />
            Plantão extra aceito por convite do gerente
          </li>
        ) : null}
        {absence ? <AbsenceItem absence={absence} /> : null}
      </ul>
    </section>
  );
}
