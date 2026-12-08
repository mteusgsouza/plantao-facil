import { hhmmLabel } from './startPresets';
import { hhmmToMinutes } from '../format';
import { FULL_DAY_HOURS } from './shiftTurn';

const DAY = 1440;

/** Quando termina, em relação ao dia do início: "" (mesmo dia), " do dia seguinte", " de 2 dias depois". */
function endDayNote(startTime: string, dutyHours: number): string {
  const days = Math.floor((hhmmToMinutes(startTime) + Math.round(dutyHours * 60)) / DAY);
  if (days <= 0) return '';
  return days === 1 ? ' do dia seguinte' : ` de ${days} dias depois`;
}

const fromMinutes = (mins: number) => {
  const t = ((mins % DAY) + DAY) % DAY;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

/**
 * Janela do plantão a partir do início ('HH:mm') e da duração, sempre com o término explícito:
 * "das 07h às 19h", "das 20h às 08h do dia seguinte", "24h, das 20h às 20h do dia seguinte".
 */
export function dutyWindow(startTime: string, dutyHours: number): string {
  const end = fromMinutes(hhmmToMinutes(startTime) + Math.round(dutyHours * 60));
  const span = `das ${hhmmLabel(startTime)} às ${hhmmLabel(end)}${endDayNote(startTime, dutyHours)}`;
  return dutyHours >= FULL_DAY_HOURS ? `${Math.round(dutyHours)}h, ${span}` : span;
}

/** Frase do assistente: "Plantão das 07h às 19h" / "Plantão de 24h: das 20h às 20h do dia seguinte". */
export function dutyPhrase(startTime: string, dutyHours: number): string {
  if (dutyHours < FULL_DAY_HOURS) return `Plantão ${dutyWindow(startTime, dutyHours)}`;
  return `Plantão de ${dutyWindow(startTime, dutyHours).replace(', ', ': ')}`;
}
