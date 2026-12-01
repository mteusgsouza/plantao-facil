import type { ComponentProps } from 'react';
import { firstName, formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface DecisionNoteProps extends Omit<ComponentProps<'p'>, 'children'> {
  /** Ex.: "Aprovado", "Recusado". */
  verb: string;
  decidedBy?: string;
  decidedAt: string;
  note?: string;
}

/** "Aprovado por Carla em 07/11 às 09:00" + nota do gerente entre aspas. */
export function DecisionNote({ verb, decidedBy, decidedAt, note, className, ...props }: DecisionNoteProps) {
  return (
    <p data-slot="decision-note" {...props} className={cn('text-sm', className)}>
      <span className="font-medium">
        {verb} por {firstName(decidedBy ?? 'gerente')}
      </span>{' '}
      <span className="text-muted-foreground num">em {formatDateTime(decidedAt)}</span>
      {note ? <span className="block text-muted-foreground">“{note}”</span> : null}
    </p>
  );
}
