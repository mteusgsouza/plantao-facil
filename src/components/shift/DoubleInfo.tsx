'use client';

import { Zap } from 'lucide-react';
import { useMemo, type ComponentProps } from 'react';
import { formatHour, periodLabel } from '@/lib/format';
import { useMockStore } from '@/lib/mock/store';
import { doubleFor, doubleHoursLabel, doubleShiftIds, findDoubles, type Double } from '@/lib/schedule/doubles';
import type { Shift } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Dobras do usuário atual (todos os grupos), recalculadas quando os plantões mudam. */
export function useMyDoubles(): Double[] {
  const { state, currentUserId } = useMockStore();
  return useMemo(
    () => findDoubles(state.shifts.filter((s) => s.assignedUserId === currentUserId)),
    [state.shifts, currentUserId],
  );
}

const NONE: ReadonlySet<string> = new Set();

/**
 * Ids dos plantões em dobra (sem detalhes), para o gerente marcar "em dobra" nas escalas do grupo.
 * Fora da visão do gerente devolve vazio: membros comuns não veem nada sobre colegas.
 */
export function useDoubleShiftIds(enabled: boolean): ReadonlySet<string> {
  const { state } = useMockStore();
  return useMemo(() => (enabled ? doubleShiftIds(state.shifts) : NONE), [enabled, state.shifts]);
}

/** "07h → 07h" */
export const doubleSpan = (d: Pick<Double, 'startsAt' | 'endsAt'>) =>
  `${formatHour(d.startsAt)} → ${formatHour(d.endsAt)}`;

/**
 * Selo "24h". `cell`: sobreposto ao canto superior direito da célula do calendário (a célula tem ~45px úteis; o selo
 * não ocupa espaço no fluxo). `inline`: pílula em linha, para cartões e detalhes.
 */
export function DoubleBadge({
  hours,
  variant = 'inline',
  className,
  ...props
}: Omit<ComponentProps<'span'>, 'children'> & { hours: number; variant?: 'cell' | 'inline' }) {
  const label = doubleHoursLabel(hours);
  return (
    <span
      data-slot="double-badge"
      data-variant={variant}
      title={`Dobra de ${label}`}
      aria-label={`Dobra de ${label}`}
      {...props}
      className={cn(
        'inline-flex items-center justify-center rounded-full bg-foreground leading-none font-bold text-background num',
        variant === 'cell'
          ? 'pointer-events-none absolute top-1 right-0.5 h-3.5 gap-px px-1 text-[9px] tracking-tight'
          : 'h-5 gap-0.5 px-1.5 text-[11px]',
        className,
      )}
    >
      {variant === 'inline' ? <Zap className="size-3" aria-hidden /> : null}
      {label}
    </span>
  );
}

/** Linha "Dobra de 24h · 07h → 07h (com o noturno extra)". */
export function DoubleLine({
  shift,
  doubles,
  className,
  ...props
}: Omit<ComponentProps<'p'>, 'children'> & { shift: Shift; doubles: Double[] }) {
  const d = doubleFor(shift.id, doubles);
  if (!d) return null;
  const other = d.first.id === shift.id ? d.second : d.first;
  return (
    <p
      data-slot="double-line"
      {...props}
      className={cn('tone-warn flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium', className)}
    >
      <Zap className="size-4 shrink-0" aria-hidden />
      <span>
        Dobra de {doubleHoursLabel(d.hours)} · <span className="num">{doubleSpan(d)}</span> (com o{' '}
        {periodLabel(other.period).toLowerCase()}
        {other.kind === 'extra' ? ' extra' : ''})
      </span>
    </p>
  );
}
