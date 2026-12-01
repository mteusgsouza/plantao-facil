import { Ban, CalendarOff, Plus, Repeat, Stethoscope, type LucideIcon } from 'lucide-react';
import type { ShiftKind, ShiftStatus } from '@/lib/types';
import type { Tone } from '@/lib/ui/colors';

const MARK_ICON = { swapped: Repeat, absent: Ban, medical_leave: Stethoscope, day_off: CalendarOff } as const;
const MARK_TONE = { swapped: 'swapped', absent: 'absent', medical_leave: 'medical', day_off: 'off' } as const;
type MarkStatus = keyof typeof MARK_ICON;

export const isStruck = (st: ShiftStatus) => st === 'absent' || st === 'medical_leave' || st === 'cancelled';

/** Mini-ícone de status/kind (troca, falta, atestado ou extra); null para plantão regular agendado. */
export function markFor(status: ShiftStatus, kind: ShiftKind): { Icon: LucideIcon; tone: Tone } | null {
  if (status in MARK_ICON) return { Icon: MARK_ICON[status as MarkStatus], tone: MARK_TONE[status as MarkStatus] };
  return kind === 'extra' ? { Icon: Plus, tone: 'extra' } : null;
}
