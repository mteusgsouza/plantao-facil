import { hhmmToMinutes as toMinutes } from '../format';

/** 'HH:mm' a partir de minutos (volta no dia: 24:30 → 00:30). */
const fromMinutes = (mins: number) => {
  const t = ((mins % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

/** "07:00" → "07h", "07:30" → "07h30" (mesmo formato de `formatHour`). */
export const hhmmLabel = (hhmm: string) => {
  const [h = '00', m = '00'] = hhmm.split(':');
  return m === '00' ? `${h}h` : `${h}h${m}`;
};

/**
 * Horários de início mais comuns para quem tem outro emprego: o início padrão de cada turno do grupo e meia hora /
 * uma hora depois (ex.: 07h, 07h30, 08h, 19h, 19h30, 20h). Sem repetições, na ordem do dia.
 */
export function startPresets(dayStart: string, nightStart: string): string[] {
  const out = [dayStart, nightStart].flatMap((s) => [0, 30, 60].map((d) => fromMinutes(toMinutes(s) + d)));
  return [...new Set(out)].sort((a, b) => toMinutes(a) - toMinutes(b));
}

/** Fim do plantão: "07:30" + 12h → "19:30". */
export const endOf = (start: string, dutyHours: number) => fromMinutes(toMinutes(start) + dutyHours * 60);

/** Janela do plantão para os cartões de turno: "19:00" + 12h → "19h–07h"; plantão de 24h ou mais → "24h desde 19h" (nunca "19h–19h"). */
export const shiftWindow = (start: string, dutyHours: number) =>
  dutyHours >= 24
    ? `${Math.round(dutyHours)}h desde ${hhmmLabel(start)}`
    : `${hhmmLabel(start)}–${hhmmLabel(endOf(start, dutyHours))}`;
