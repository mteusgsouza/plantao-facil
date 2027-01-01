'use client';

import { addDays, endOfWeek, startOfDay, startOfWeek } from 'date-fns';
import { useLayoutEffect } from 'react';
import type { RangeStatus } from './shiftRange';
import { useMockStore } from './store';

const MONDAY = { weekStartsOn: 1 } as const;

/**
 * Toda tela que mostra um período (dia, semana, mês ou ano) chama isto com ele: os plantões de [from, to] passam a
 * existir no estado, em semanas inteiras, que é o que a grade do mês desenha (A-12). Devolve se os dados já chegaram; para
 * a frente é sempre `ready`. Roda antes de pintar: o mês novo não pisca vazio.
 */
export function useShiftRange(from: Date, to: Date): RangeStatus {
  const { showRange, rangeStatus } = useMockStore();
  const a = startOfWeek(from, MONDAY).getTime();
  const b = addDays(startOfDay(endOfWeek(to, MONDAY)), 1).getTime();
  useLayoutEffect(() => showRange({ from: new Date(a), to: new Date(b) }), [a, b, showRange]);
  return rangeStatus(from);
}
