import type { GroupColor, Period, ShiftKind, ShiftStatus, StaffingLevel } from '../types';

/** Nomes de tom semântico. Cada tom tem classes Tailwind: bg-X-soft, text-X-fg, border-X-border, bg-X (sólido),
 *  e utilitários prontos `.tone-X` (soft+fg+border) e `.tone-X-solid` definidos em globals.css. */
export type Tone =
  | 'day'
  | 'night'
  | 'swapped'
  | 'absent'
  | 'medical'
  | 'extra'
  | 'personal'
  | 'off'
  | 'vacation'
  | 'ok'
  | 'warn'
  | 'critical';

export interface ToneClasses {
  /** soft bg + fg text + border (utilitário .tone-X) */
  soft: string;
  /** fundo sólido + texto branco */
  solid: string;
  /** apenas texto */
  text: string;
  /** apenas fundo suave */
  bg: string;
  /** apenas borda */
  border: string;
  /** ponto/indicador sólido */
  dot: string;
}

// Classes escritas por extenso para o Tailwind detectá-las.
export const TONES: Record<Tone, ToneClasses> = {
  day: {
    soft: 'tone-day',
    solid: 'tone-day-solid',
    text: 'text-day-fg',
    bg: 'bg-day-soft',
    border: 'border-day-border',
    dot: 'bg-day',
  },
  night: {
    soft: 'tone-night',
    solid: 'tone-night-solid',
    text: 'text-night-fg',
    bg: 'bg-night-soft',
    border: 'border-night-border',
    dot: 'bg-night',
  },
  swapped: {
    soft: 'tone-swapped',
    solid: 'tone-swapped-solid',
    text: 'text-swapped-fg',
    bg: 'bg-swapped-soft',
    border: 'border-swapped-border',
    dot: 'bg-swapped',
  },
  absent: {
    soft: 'tone-absent',
    solid: 'tone-absent-solid',
    text: 'text-absent-fg',
    bg: 'bg-absent-soft',
    border: 'border-absent-border',
    dot: 'bg-absent',
  },
  medical: {
    soft: 'tone-medical',
    solid: 'tone-medical-solid',
    text: 'text-medical-fg',
    bg: 'bg-medical-soft',
    border: 'border-medical-border',
    dot: 'bg-medical',
  },
  extra: {
    soft: 'tone-extra',
    solid: 'tone-extra-solid',
    text: 'text-extra-fg',
    bg: 'bg-extra-soft',
    border: 'border-extra-border',
    dot: 'bg-extra',
  },
  personal: {
    soft: 'tone-personal',
    solid: 'tone-personal-solid',
    text: 'text-personal-fg',
    bg: 'bg-personal-soft',
    border: 'border-personal-border',
    dot: 'bg-personal',
  },
  off: {
    soft: 'tone-off',
    solid: 'tone-off-solid',
    text: 'text-off-fg',
    bg: 'bg-off-soft',
    border: 'border-off-border',
    dot: 'bg-off',
  },
  vacation: {
    soft: 'tone-vacation',
    solid: 'tone-vacation-solid',
    text: 'text-vacation-fg',
    bg: 'bg-vacation-soft',
    border: 'border-vacation-border',
    dot: 'bg-vacation',
  },
  ok: {
    soft: 'tone-ok',
    solid: 'tone-ok-solid',
    text: 'text-ok-fg',
    bg: 'bg-ok-soft',
    border: 'border-ok-border',
    dot: 'bg-ok',
  },
  warn: {
    soft: 'tone-warn',
    solid: 'tone-warn-solid',
    text: 'text-warn-fg',
    bg: 'bg-warn-soft',
    border: 'border-warn-border',
    dot: 'bg-warn',
  },
  critical: {
    soft: 'tone-critical',
    solid: 'tone-critical-solid',
    text: 'text-critical-fg',
    bg: 'bg-critical-soft',
    border: 'border-critical-border',
    dot: 'bg-critical',
  },
};

export const PERIOD_TONE: Record<Period, Tone> = { day: 'day', night: 'night' };
export const LEVEL_TONE: Record<StaffingLevel, Tone> = { ok: 'ok', warn: 'warn', critical: 'critical' };
export const KIND_TONE: Record<ShiftKind, Tone | undefined> = { regular: undefined, extra: 'extra' };
export const STATUS_TONE: Record<ShiftStatus, Tone | undefined> = {
  scheduled: undefined,
  swapped: 'swapped',
  absent: 'absent',
  medical_leave: 'medical',
  cancelled: 'personal',
  day_off: 'off',
};

export const PERIOD_LABEL: Record<Period, string> = { day: 'Diurno', night: 'Noturno' };
export const STATUS_LABEL: Record<ShiftStatus, string> = {
  scheduled: 'Agendado',
  swapped: 'Trocado',
  absent: 'Falta',
  medical_leave: 'Atestado',
  cancelled: 'Cancelado',
  day_off: 'Folga',
};
export const KIND_LABEL: Record<ShiftKind, string> = { regular: 'Regular', extra: 'Extra' };
export const LEVEL_LABEL: Record<StaffingLevel, string> = { ok: 'Completo', warn: 'Atenção', critical: 'Crítico' };

export const GROUP_COLORS: GroupColor[] = ['teal', 'rose', 'violet', 'sky', 'lime', 'orange'];
export const GROUP_COLOR_LABEL: Record<GroupColor, string> = {
  teal: 'Verde-azulado',
  rose: 'Rosa',
  violet: 'Violeta',
  sky: 'Azul-céu',
  lime: 'Lima',
  orange: 'Laranja',
};
/** Cor da agenda pessoal (compromissos) na barra do calendário. */
export const PERSONAL_COLOR = 'var(--tone-personal-icon)';

/** Valores CSS (var) da cor do grupo: strong = barra/ícone, soft = fundo do chip, fg = texto. */
export function groupColorVars(color: GroupColor) {
  return { strong: `var(--grp-${color})`, soft: `var(--grp-${color}-soft)`, fg: `var(--grp-${color}-fg)` };
}
