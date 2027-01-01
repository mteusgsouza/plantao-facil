'use client';

import { parseISO } from 'date-fns';
import type { ComponentProps } from 'react';
import { TurnIcon } from '@/components/shift/TurnIcon';
import { formatDayShort } from '@/lib/format';
import { useMockStore } from '@/lib/mock/store';
import type { SwapOutcomeDay, SwapOutcomeLine } from '@/lib/personal/swapOutcome';
import { shiftTimeLabel } from '@/lib/schedule/shiftTurn';
import { groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface SwapOutcomeProps extends Omit<ComponentProps<'section'>, 'children'> {
  days: SwapOutcomeDay[];
  /** Colega da troca, se informado. */
  contactName?: string;
  classNames?: Partial<Record<'root' | 'title' | 'day' | 'line', string>>;
}

function statusText({ role }: SwapOutcomeLine, contactName?: string) {
  if (role === 'given') return `Você não vai: ${contactName ?? 'outra pessoa'} faz`;
  return role === 'payback' ? 'Você vai, pagando a troca' : 'Você vai, continua igual';
}

function OutcomeLine({
  line,
  contactName,
  className,
}: {
  line: SwapOutcomeLine;
  contactName?: string;
  className?: string;
}) {
  const { state } = useMockStore();
  const group = state.groups.find((g) => g.id === line.groupId);
  const color = group ? groupColorVars(group.color) : undefined;
  const given = line.role === 'given';
  return (
    <li data-slot="swap-outcome-line" data-role={line.role} className={cn('flex items-center gap-3', className)}>
      <span
        className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', given && 'opacity-50')}
        style={color ? { backgroundColor: color.soft, color: color.fg } : undefined}
      >
        <TurnIcon shift={line} className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate font-medium num', given && 'text-muted-foreground line-through')}>
          {group?.name ? `${group.name} · ` : ''}
          {shiftTimeLabel(line)}
        </span>
        <span className="block text-xs text-muted-foreground">{statusText(line, contactName)}</span>
      </span>
    </li>
  );
}

/**
 * "Vai ficar assim": os dias da troca com todos os plantões da pessoa, lugar e cor, antes de registrar (L-06). Mostra o
 * resultado em vez de explicar, para quem escolheu o plantão errado perceber na hora.
 */
export function SwapOutcome({ days, contactName, className, classNames, ...props }: SwapOutcomeProps) {
  return (
    <section
      data-slot="swap-outcome"
      role="status"
      aria-label="Vai ficar assim"
      {...props}
      className={cn('flex flex-col gap-3 rounded-xl border bg-muted/50 p-3 text-sm', classNames?.root, className)}
    >
      <p className={cn('font-medium', classNames?.title)}>Vai ficar assim:</p>
      {days.map((d) => (
        <div key={d.key} data-slot="swap-outcome-day" className={cn('flex flex-col gap-2', classNames?.day)}>
          <p className="text-xs font-semibold text-muted-foreground num">{formatDayShort(parseISO(d.key))}</p>
          <ul className="flex flex-col gap-2">
            {d.lines.map((l) => (
              <OutcomeLine key={l.key} line={l} contactName={contactName} className={classNames?.line} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
