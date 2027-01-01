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

/** Minutos desde 00:00 (de qualquer dia) em 'HH:mm'. */
export const fromMinutes = (mins: number) => {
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

/**
 * Horários de início de um ciclo: um só quando ele fecha em dias inteiros (12x36); mais de um quando não fecha (12x48
 * começa às 07h, depois às 19h…).
 */
export function cycleStartTimes(startTime: string, cycleHours: number): string[] {
  const out = [startTime];
  for (let min = hhmmToMinutes(startTime) + cycleHours * 60; ; min += cycleHours * 60) {
    const next = fromMinutes(min);
    if (out.includes(next)) return out;
    out.push(next);
  }
}

/**
 * Horário de uma escala inteira. Igual a `dutyWindow`, menos quando o início muda a cada plantão: "das 07h às 19h e
 * depois das 19h às 07h do dia seguinte, alternando".
 */
export function scheduleWindow(startTime: string, dutyHours: number, cycleHours: number): string {
  const starts = cycleStartTimes(startTime, cycleHours);
  const [first = startTime, second] = starts;
  if (!second) return dutyWindow(first, dutyHours);
  if (starts.length === 2)
    return `${dutyWindow(first, dutyHours)} e depois ${dutyWindow(second, dutyHours)}, alternando`;
  return `${dutyHours}h, e o início muda a cada plantão (${starts.slice(0, 3).map(hhmmLabel).join(', ')}…)`;
}

/** Frase do assistente: "Plantão das 07h às 19h" / "Plantão de 24h: das 20h às 20h do dia seguinte". */
export function dutyPhrase(startTime: string, dutyHours: number): string {
  if (dutyHours < FULL_DAY_HOURS) return `Plantão ${dutyWindow(startTime, dutyHours)}`;
  return `Plantão de ${dutyWindow(startTime, dutyHours).replace(', ', ': ')}`;
}
