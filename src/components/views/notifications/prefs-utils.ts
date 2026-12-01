import { format } from 'date-fns';
import type { NotificationPrefs } from '@/lib/types';

export const DAY_OPTIONS: { value: NotificationPrefs['dayShiftReminder']; label: string }[] = [
  { value: 'eve_20h', label: 'Na véspera, 20h' },
  { value: 'eve_21h', label: 'Na véspera, 21h' },
  { value: 'same_day_05h', label: 'No dia, 05h' },
  { value: 'off', label: 'Desligado' },
];
export const NIGHT_OPTIONS: { value: NotificationPrefs['nightShiftReminder']; label: string }[] = [
  { value: 'same_day_12h', label: 'No dia, 12h' },
  { value: 'same_day_15h', label: 'No dia, 15h' },
  { value: 'same_day_17h', label: 'No dia, 17h' },
  { value: 'off', label: 'Desligado' },
];

/** "HH:mm" */
export const hm = (d: Date) => format(d, 'HH:mm');

export const SELECT_CLASS =
  'h-11 rounded-lg border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring';
