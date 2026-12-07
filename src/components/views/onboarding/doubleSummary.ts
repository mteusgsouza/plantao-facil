import { format } from 'date-fns';
import { periodLabel, weekdayAbbr } from '@/lib/format';
import { doubleHoursLabel } from '@/lib/schedule/doubles';
import { whereLabel } from '@/lib/schedule/placeLabel';
import type { Period } from '@/lib/types';
import type { PreviewDouble } from './computePreview';

export interface DoubleSummaryItem {
  key: string;
  otherGroup: string;
  otherPersonal?: boolean;
  otherPeriod: Period;
  hours: number;
  /** Plantões novos (dias) que emendam. */
  doubles: PreviewDouble[];
}

/** Agrupa os plantões emendados entre grupos por (grupo vizinho, turno vizinho, horas); a mais frequente primeiro. */
export function summarizeDoubles(items: PreviewDouble[]): DoubleSummaryItem[] {
  const map = new Map<string, DoubleSummaryItem>();
  for (const d of items) {
    const key = `${d.otherGroup}|${d.otherPeriod}|${d.hours}`;
    const cur = map.get(key) ?? {
      key,
      otherGroup: d.otherGroup,
      otherPersonal: d.otherPersonal,
      otherPeriod: d.otherPeriod,
      hours: d.hours,
      doubles: [],
    };
    cur.doubles.push(d);
    map.set(key, cur);
  }
  return [...map.values()]
    .map((i) => ({ ...i, doubles: i.doubles.sort((a, b) => a.shift.startsAt.localeCompare(b.shift.startsAt)) }))
    .sort((a, b) => b.doubles.length - a.doubles.length || a.otherGroup.localeCompare(b.otherGroup));
}

/** "Em 8 dias você emenda com seu diurno no grupo UTI Adulto (24h seguidas)" */
export function doubleSummaryText(i: DoubleSummaryItem): string {
  const n = i.doubles.length;
  return `Em ${n} ${n === 1 ? 'dia' : 'dias'} você emenda com seu ${periodLabel(i.otherPeriod).toLowerCase()} ${whereLabel([{ name: i.otherGroup, personal: i.otherPersonal }])} (${doubleHoursLabel(i.hours)} seguidas)`;
}

/** "05/12 (sex)" */
export function doubleDayLabel(d: PreviewDouble): string {
  const date = new Date(d.shift.startsAt);
  return `${format(date, 'dd/MM')} (${weekdayAbbr(date)})`;
}

/** Nota curta do cartão do passo "Seus dias": "emenda com UTI Adulto em 8 dias" (null sem plantões emendados entre grupos). */
export function doubleCardNote(items: DoubleSummaryItem[]): string | null {
  if (items.length === 0) return null;
  const total = items.reduce((n, i) => n + i.doubles.length, 0);
  const groups = [...new Set(items.map((i) => i.otherGroup))];
  return `emenda com ${groups.join(' e ')} em ${total} ${total === 1 ? 'dia' : 'dias'}`;
}
