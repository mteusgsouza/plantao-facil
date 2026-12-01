import { differenceInCalendarDays } from 'date-fns';
import { formatDayLong, formatHour } from '../format';

const MINUTE = 60_000;

export interface ShiftHeadline {
  /** Plantão já começou e ainda não terminou. */
  ongoing: boolean;
  /** Rótulo pequeno acima do título: "Você está de plantão" ou "Próximo plantão". */
  eyebrow: string;
  /** Ex.: "até 19h · faltam 4h20", "hoje às 19h", "amanhã às 07h", "sexta-feira, 4 de dezembro · 07h". */
  title: string;
}

/** "faltam 4h20", "falta 1h", "faltam 35 min", "falta 1 min" (arredonda para baixo, mínimo 1 min). */
export function timeLeftLabel(end: Date, now: Date): string {
  const total = Math.max(1, Math.floor((end.getTime() - now.getTime()) / MINUTE));
  if (total < 60) return `${total === 1 ? 'falta' : 'faltam'} ${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h === 1 && m === 0 ? 'falta' : 'faltam'} ${h}h${m ? String(m).padStart(2, '0') : ''}`;
}

/** Título do cartão do plantão principal: diz se a pessoa já está de plantão (e quanto falta) ou quando começa. */
export function shiftHeadline(startsAt: Date, endsAt: Date, now: Date): ShiftHeadline {
  if (startsAt <= now && now < endsAt) {
    return {
      ongoing: true,
      eyebrow: 'Você está de plantão',
      title: `até ${formatHour(endsAt)} · ${timeLeftLabel(endsAt, now)}`,
    };
  }
  const diff = differenceInCalendarDays(startsAt, now);
  const title =
    diff === 0
      ? `hoje às ${formatHour(startsAt)}`
      : diff === 1
        ? `amanhã às ${formatHour(startsAt)}`
        : `${formatDayLong(startsAt)} · ${formatHour(startsAt)}`;
  return { ongoing: false, eyebrow: 'Próximo plantão', title };
}
