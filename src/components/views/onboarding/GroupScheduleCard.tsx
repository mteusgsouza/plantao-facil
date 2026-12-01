import Link from 'next/link';
import type { ComponentProps } from 'react';
import { buttonVariants, Button } from '@/components/ui/button';
import { firstName } from '@/lib/format';
import type { GroupScheduleRow } from '@/lib/mock/scheduleSelectors';
import { patternSummary } from '@/lib/schedule/patternSummary';
import { groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface GroupScheduleCardProps extends Omit<ComponentProps<'li'>, 'children'> {
  row: GroupScheduleRow;
  onCancelRequest: (requestId: string) => void;
  classNames?: Partial<Record<'root' | 'header' | 'current' | 'pending' | 'action', string>>;
}

function actionLabel(row: GroupScheduleRow) {
  if (row.isManager) return 'Mudar minha escala';
  return row.pattern ? 'Pedir mudança de escala' : 'Cadastrar escala';
}

/** Um grupo em "Minha escala": escala atual, pedido pendente (com cancelar) e o botão para pedir mudança. */
export function GroupScheduleCard({ row, onCancelRequest, className, classNames, ...props }: GroupScheduleCardProps) {
  const { group, pattern, request, approver } = row;
  return (
    <li
      data-slot="group-schedule-card"
      data-has-pattern={pattern ? '' : undefined}
      data-pending={request ? '' : undefined}
      {...props}
      className={cn('flex flex-col gap-3 rounded-xl border bg-card p-4', classNames?.root, className)}
    >
      <div data-slot="group-schedule-header" className={cn('flex items-center gap-2', classNames?.header)}>
        <span
          aria-hidden
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: groupColorVars(group.color).strong }}
        />
        <h2 className="font-display text-base font-semibold">{group.name}</h2>
      </div>
      <p data-slot="group-schedule-current" className={cn('text-sm', classNames?.current)}>
        <span className="block text-xs text-muted-foreground">Escala atual</span>
        {pattern ? (
          <span className="font-medium num">{patternSummary(pattern)}</span>
        ) : (
          <span className="text-muted-foreground">Sem escala cadastrada</span>
        )}
      </p>
      {request ? (
        <div
          data-slot="group-schedule-pending"
          className={cn(
            'tone-swapped flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm',
            classNames?.pending,
          )}
        >
          <span>
            {request.kind === 'join' ? 'Entrada pedida' : 'Mudança pedida'}:{' '}
            <span className="font-medium num">{patternSummary(request.pattern)}</span> · aguardando{' '}
            {approver ? firstName(approver.name) : 'o gerente'}
          </span>
          <Button variant="outline" className="h-11 sm:h-8" onClick={() => onCancelRequest(request.id)}>
            Cancelar pedido
          </Button>
        </div>
      ) : null}
      <Link
        href={`/escala/nova?group=${group.id}`}
        className={cn(buttonVariants({ variant: pattern ? 'outline' : 'default' }), 'h-11', classNames?.action)}
      >
        {actionLabel(row)}
      </Link>
    </li>
  );
}
