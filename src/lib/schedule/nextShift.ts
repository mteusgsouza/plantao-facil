import { addDays, format, isSameDay, startOfDay } from 'date-fns';
import { weekdayAbbr } from '../format';
import { atTime } from './generate';

const HOUR = 3_600_000;
/** Quantos plantões seguintes mostrar em `followUps`. */
const FOLLOW_UPS = 3;

export interface NextShiftInput {
  cycleHours: number;
  dutyHours: number;
  /** 'HH:mm' */
  startTime: string;
  now: Date;
}

export interface NextShiftOption {
  /** Instante de início do plantão (âncora do ciclo). */
  anchorStart: Date;
  /** Plantão em andamento (já começou e ainda não terminou). */
  ongoing: boolean;
  /** Ex.: "Hoje, ter 01/12", "Amanhã, qua 02/12", "Depois de amanhã, qui 03/12", "sex 04/12"; "Estou de plantão agora" se em andamento. */
  label: string;
  /** Ex.: "hoje", "amanhã", "depois de amanhã", "sex 04/12"; "agora" se em andamento. */
  shortLabel: string;
  /** Início dos plantões seguintes ao desta opção (até 3). */
  followUps: Date[];
}

const dayText = (d: Date) => `${weekdayAbbr(d)} ${format(d, 'dd/MM')}`;

/** Quantos dias o próximo plantão pode estar à frente: nº de dias do ciclo (mínimo 2). */
export function nextShiftCount(cycleHours: number) {
  return Math.min(20, Math.max(2, Math.ceil(cycleHours / 24)));
}

/** Plantão em andamento agora (começou hoje ou ontem às `startTime` e ainda não terminou), ou null. */
export function ongoingShiftStart({ dutyHours, startTime, now }: Omit<NextShiftInput, 'cycleHours'>): Date | null {
  for (const back of [0, 1]) {
    const start = atTime(addDays(startOfDay(now), -back), startTime);
    if (start <= now && now.getTime() < start.getTime() + dutyHours * HOUR) return start;
  }
  return null;
}

function relative(date: Date, now: Date) {
  if (isSameDay(date, now)) return { short: 'hoje', long: `Hoje, ${dayText(date)}` };
  if (isSameDay(date, addDays(now, 1))) return { short: 'amanhã', long: `Amanhã, ${dayText(date)}` };
  if (isSameDay(date, addDays(now, 2)))
    return { short: 'depois de amanhã', long: `Depois de amanhã, ${dayText(date)}` };
  return { short: dayText(date), long: dayText(date) };
}

function option(anchor: Date, input: NextShiftInput, ongoing: boolean): NextShiftOption {
  const rel = relative(anchor, input.now);
  const followUps = Array.from(
    { length: FOLLOW_UPS },
    (_, k) => new Date(anchor.getTime() + (k + 1) * input.cycleHours * HOUR),
  );
  return {
    anchorStart: anchor,
    ongoing,
    label: ongoing ? 'Estou de plantão agora' : rel.long,
    shortLabel: ongoing ? 'agora' : rel.short,
    followUps,
  };
}

/**
 * Possíveis datas do próximo plantão: os próximos N dias (N = dias do ciclo) em que o início às `startTime` ainda
 * não passou, já que o próximo plantão cai obrigatoriamente em um deles. Se há plantão em andamento, ele vem primeiro.
 */
export function nextShiftOptions(input: NextShiftInput): NextShiftOption[] {
  const { cycleHours, startTime, now } = input;
  if (!(cycleHours > 0)) return [];
  const out: NextShiftOption[] = [];
  const ongoing = ongoingShiftStart(input);
  if (ongoing) out.push(option(ongoing, input, true));
  const n = nextShiftCount(cycleHours);
  // o plantão em andamento já cobre a fase em que o próximo cairia daqui a um ciclo
  const covered = ongoing ? ongoing.getTime() + cycleHours * HOUR : null;
  for (let i = 0, found = 0; found < n && i < n + 2; i++) {
    const start = atTime(addDays(startOfDay(now), i), startTime);
    if (start <= now) continue;
    found++;
    if (start.getTime() !== covered) out.push(option(start, input, false));
  }
  return out;
}
