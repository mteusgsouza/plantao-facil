import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

type D = Date | string;
const toDate = (d: D) => (typeof d === 'string' ? parseISO(d) : d);

const WEEKDAY_ABBR = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const weekdayAbbr = (d: D) => WEEKDAY_ABBR[toDate(d).getDay()]!;
/** "seg, 02/12" */
export const formatDayShort = (d: D) => `${weekdayAbbr(d)}, ${format(toDate(d), 'dd/MM')}`;
/** "quarta-feira, 2 de dezembro" */
export const formatDayLong = (d: D) => format(toDate(d), "EEEE, d 'de' MMMM", { locale: ptBR });
/** "02/12/2026" */
export const formatDate = (d: D) => format(toDate(d), 'dd/MM/yyyy', { locale: ptBR });
/** "07h" (ou "07h30" se houver minutos) */
export const formatHour = (d: D) => {
  const x = toDate(d);
  return x.getMinutes() === 0 ? format(x, "HH'h'") : format(x, "HH'h'mm");
};
/** "07h–19h" */
export const formatRange = (a: D, b: D) => `${formatHour(a)}–${formatHour(b)}`;
/** "dezembro 2026" */
export const formatMonth = (d: D) => format(toDate(d), 'MMMM yyyy', { locale: ptBR });
/** "qua 03/12" */
export const dayLabel = (d: D) => `${weekdayAbbr(d)} ${format(toDate(d), 'dd/MM')}`;
/** "qua 03/12 19h–07h" */
export const shiftWhen = (s: { startsAt: D; endsAt: D }) =>
  `${dayLabel(s.startsAt)} ${formatRange(s.startsAt, s.endsAt)}`;
/** "seg 20h a ter 20h" (dia da semana + hora nas duas pontas, L-03). */
export const formatSpan = (a: D, b: D) => `${weekdayAbbr(a)} ${formatHour(a)} a ${weekdayAbbr(b)} ${formatHour(b)}`;
/** "seg, 02/12 · 07h–19h" */
export const formatShiftWhen = (a: D, b: D) => `${formatDayShort(a)} · ${formatRange(a, b)}`;
/** "01/12 às 09:00" */
export const formatDateTime = (d: D) => format(toDate(d), "dd/MM 'às' HH:mm", { locale: ptBR });
/** Texto relativo curto para notificações: "há 2 h", "ontem", "01/12". */
export const formatRelative = (d: D, now: Date) => {
  const x = toDate(d);
  const diffH = (now.getTime() - x.getTime()) / 3600000;
  if (diffH < 0) return formatDateTime(x);
  if (diffH < 1) return 'agora há pouco';
  if (diffH < 24) return `há ${Math.floor(diffH)} h`;
  if (diffH < 48) return 'ontem';
  return format(x, 'dd/MM', { locale: ptBR });
};
export const periodLabel = (p: 'day' | 'night') => (p === 'day' ? 'Diurno' : 'Noturno');
export const firstName = (name: string) => name.split(' ')[0] ?? name;
export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
/** Converte 'HH:mm' em minutos desde 00:00. */
export const hhmmToMinutes = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
/** Texto sem acentos/maiúsculas, com `-` entre palavras: "Pronto-Socorro Adulto" -> "pronto-socorro-adulto". */
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
