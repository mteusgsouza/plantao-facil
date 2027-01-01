'use client';

import { Zap } from 'lucide-react';
import { useMemo, type ComponentProps } from 'react';
import { useMockStore } from '@/lib/mock/store';
import {
  doubleFor,
  doubleHoursLabel,
  doubleShiftIds,
  doubleWarning,
  findDoubles,
  type Double,
} from '@/lib/schedule/doubles';
import type { Shift } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

/** Plantões emendados do usuário atual (todos os grupos), recalculados quando os plantões mudam. */
export function useMyDoubles(): Double[] {
  const { state, currentUserId } = useMockStore();
  return useMemo(
    () => findDoubles(state.shifts.filter((s) => s.assignedUserId === currentUserId)),
    [state.shifts, currentUserId],
  );
}

const NONE: ReadonlySet<string> = new Set();

/**
 * Ids dos plantões emendados (sem detalhes), para o gerente marcar "emendado" nas escalas do grupo.
 * Fora da visão do gerente devolve vazio: membros comuns não veem nada sobre colegas.
 */
export function useDoubleShiftIds(enabled: boolean): ReadonlySet<string> {
  const { state } = useMockStore();
  return useMemo(() => (enabled ? doubleShiftIds(state.shifts) : NONE), [enabled, state.shifts]);
}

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
      title={`${label} seguidas`}
      aria-label={`${label} seguidas`}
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

/**
 * Linha "Emenda com seu plantão noturno extra: 24h seguidas, de seg 07h até ter 07h". `plain`: uma linha discreta, só
 * "24h seguidas, de … até …", para o painel do dia.
 */
export function DoubleLine({
  shift,
  doubles,
  variant = 'box',
  className,
  ...props
}: Omit<ComponentProps<'p'>, 'children'> & { shift: Shift; doubles: Double[]; variant?: 'box' | 'plain' }) {
  const d = doubleFor(shift.id, doubles);
  if (!d) return null;
  const other = d.first.id === shift.id ? d.second : d.first;
  const w = doubleWarning(d, shift.id);
  if (variant === 'plain')
    return (
      <p
        data-slot="double-line"
        data-variant="plain"
        {...props}
        className={cn('flex items-center gap-1.5 text-xs font-medium num', TONES.warn.text, className)}
      >
        <Zap className="size-3.5 shrink-0" aria-hidden /> {w.seguidas}
      </p>
    );
  return (
    <p
      data-slot="double-line"
      {...props}
      className={cn('tone-warn flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium', className)}
    >
      <Zap className="size-4 shrink-0" aria-hidden />
      <span>
        Emenda com {w.outro}
        {other.kind === 'extra' ? ' extra' : ''}: <span className="num">{w.seguidas}</span>
      </span>
    </p>
  );
}
