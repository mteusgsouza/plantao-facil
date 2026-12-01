export type ScaleType = 'even' | 'odd' | '12x36' | '24x72' | '12x60' | 'weekdays' | 'custom';
export interface ScaleValue {
  type: ScaleType;
  customWork: number;
  customRest: number;
}
export type StartKind = 'day' | 'night' | 'other';

export const SCALE_TYPES: { id: ScaleType; title: string; hint: string }[] = [
  { id: 'even', title: 'Dias pares', hint: 'Trabalha nos dias pares do mês: 2, 4, 6…' },
  { id: 'odd', title: 'Dias ímpares', hint: 'Trabalha nos dias ímpares do mês: 1, 3, 5…' },
  { id: '12x36', title: '12x36 — dia sim, dia não', hint: '12 h de plantão, 36 h de folga (ciclo de 48 h)' },
  { id: '24x72', title: '24x72', hint: '24 h de plantão, 72 h de folga (ciclo de 96 h)' },
  { id: '12x60', title: '12x60', hint: '12 h de plantão, 60 h de folga (ciclo de 72 h)' },
  { id: 'weekdays', title: 'Dias fixos da semana', hint: 'Ex.: seg, qua, sex' },
  { id: 'custom', title: 'Personalizado', hint: 'Horas de trabalho + horas de folga' },
];

const CYCLES = { '12x36': [12, 36], '24x72': [24, 72], '12x60': [12, 60] } as const;

/** Abreviações indexadas por `Date#getDay()` (0 = dom). */
export const WEEK = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/** Ordem de exibição dos dias da semana: seg … dom. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const isCycleType = (t: ScaleType) => t === '12x36' || t === '24x72' || t === '12x60' || t === 'custom';

/** Para tipos de ciclo: duração do plantão, ciclo total e rótulo. Ex.: 12x36 => duty 12, cycle 48. */
export function resolveCycle(v: ScaleValue) {
  if (v.type === 'custom') {
    const duty = Math.max(1, Math.round(v.customWork || 0));
    const rest = Math.max(0, Math.round(v.customRest || 0));
    return { dutyHours: duty, cycleHours: duty + rest, label: `${duty}x${rest}` };
  }
  if (v.type in CYCLES) {
    const [d, r] = CYCLES[v.type as keyof typeof CYCLES];
    return { dutyHours: d, cycleHours: d + r, label: v.type };
  }
  return null;
}
export type ResolvedCycle = NonNullable<ReturnType<typeof resolveCycle>>;

export function isCustomScaleValid(v: ScaleValue) {
  return v.customWork >= 1 && v.customWork <= 48 && v.customRest >= 0 && v.customWork + v.customRest <= 480;
}

/** Dias selecionados em ordem seg…dom, como abreviações. */
export const weekdayNames = (days: number[]) => WEEK_ORDER.filter((d) => days.includes(d)).map((d) => WEEK[d]!);
