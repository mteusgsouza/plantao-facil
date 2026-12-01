import { formatRange, weekdayAbbr } from '../format';
import type { PersonalEvent } from '../types';

/** "Consulta · qui 14h–15h" (evento de dia inteiro: "Viagem · qui, dia todo"). */
export function personalEventLabel(ev: Pick<PersonalEvent, 'title' | 'startsAt' | 'endsAt' | 'allDay'>): string {
  const when = ev.allDay
    ? `${weekdayAbbr(ev.startsAt)}, dia todo`
    : `${weekdayAbbr(ev.startsAt)} ${formatRange(ev.startsAt, ev.endsAt)}`;
  return `${ev.title} · ${when}`;
}

/**
 * Aviso (não bloqueia) para o próprio usuário antes de aceitar/confirmar algo que bate com a agenda pessoal.
 * Vazio se não há conflito.
 */
export function personalConflictMessage(events: PersonalEvent[] | undefined, action = 'aceitar'): string {
  if (!events?.length) return '';
  const list = events.map(personalEventLabel).join('; ');
  const what = events.length === 1 ? 'um compromisso pessoal' : 'compromissos pessoais';
  return `Você tem ${what} nesse horário: ${list}. Pode ${action} mesmo assim.`;
}
