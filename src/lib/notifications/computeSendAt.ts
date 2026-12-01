import type { NotificationPrefs, Shift } from '../types';

/**
 * Cálculo (puro) do horário de envio de avisos.
 *
 * DECISÃO (janela pós-noturno): se o aviso cair dentro do silêncio pós-noturno (07:00–14:00 do dia em que o
 * usuário saiu de um noturno), ele é movido para o FIM da janela (14:00), desde que isso ainda seja ANTES do
 * início do plantão. Se não for (plantão começa antes das 14h), cai para o início da janela. Já para a janela de
 * sono (quietStart–quietEnd) o lembrete de plantão é movido para o último horário permitido ANTES dela
 * (o aviso nunca depende de o usuário acordar), e avisos de evento são adiados para o FIM dela.
 * Nunca depois do início do plantão; nunca antes de `now` (quando informado).
 */

export const DEFAULT_TZ = 'America/Sao_Paulo';
const POST_NIGHT_START = 7 * 60;
const POST_NIGHT_END = 14 * 60;

export interface DayParts {
  y: number;
  m: number;
  d: number;
}
interface Parts extends DayParts {
  h: number;
  min: number;
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    });
    fmtCache.set(tz, f);
  }
  return f;
}

/** Componentes de data/hora de `date` no fuso `tz`. */
export function partsInTz(date: Date, tz: string = DEFAULT_TZ): Parts {
  const o: Record<string, number> = {};
  for (const p of fmt(tz).formatToParts(date)) if (p.type !== 'literal') o[p.type] = Number(p.value);
  return { y: o.year!, m: o.month!, d: o.day!, h: o.hour!, min: o.minute! };
}

/** Instante correspondente à data/hora local `tz` (dia pode transbordar: d=0, d=32...). */
export function zonedTime(day: DayParts, minutesOfDay: number, tz: string = DEFAULT_TZ): Date {
  const { y, m, d } = day;
  const wall = Date.UTC(y, m - 1, d, 0, minutesOfDay);
  let guess = wall;
  for (let i = 0; i < 3; i++) {
    const p = partsInTz(new Date(guess), tz);
    const got = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
    const diff = wall - got;
    if (diff === 0) break;
    guess += diff;
  }
  return new Date(guess);
}

export const hhmm = (s: string): number => {
  const [h, m] = s.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

interface Window {
  start: Date;
  end: Date;
  kind: 'sleep' | 'postNight';
}

/** Janelas de silêncio que podem tocar o dia local de `around` (dia anterior, o dia e o seguinte). */
function windowsAround(around: Date, prefs: NotificationPrefs, userShifts: Shift[], tz: string): Window[] {
  const out: Window[] = [];
  const p = partsInTz(around, tz);
  const qs = hhmm(prefs.quietStart);
  const qe = hhmm(prefs.quietEnd);
  if (qs !== qe) {
    for (let off = -1; off <= 1; off++) {
      const start = zonedTime({ y: p.y, m: p.m, d: p.d + off }, qs, tz);
      const end = zonedTime({ y: p.y, m: p.m, d: p.d + off + (qs > qe ? 1 : 0) }, qe, tz);
      out.push({ start, end, kind: 'sleep' });
    }
  }
  if (prefs.postNightSilence) {
    for (const s of userShifts) {
      if (s.period !== 'night' || (s.status !== 'scheduled' && s.status !== 'swapped')) continue;
      const e = partsInTz(new Date(s.endsAt), tz);
      out.push({
        start: zonedTime({ y: e.y, m: e.m, d: e.d }, POST_NIGHT_START, tz),
        end: zonedTime({ y: e.y, m: e.m, d: e.d }, POST_NIGHT_END, tz),
        kind: 'postNight',
      });
    }
  }
  return out;
}

/** Estritamente dentro: os extremos (início e fim) são horários permitidos. */
const inside = (t: Date, w: Window) => t.getTime() > w.start.getTime() && t.getTime() < w.end.getTime();

function baseReminder(shift: Shift, prefs: NotificationPrefs, tz: string): Date | null {
  const s = partsInTz(new Date(shift.startsAt), tz);
  if (shift.period === 'day') {
    switch (prefs.dayShiftReminder) {
      case 'off':
        return null;
      case 'eve_20h':
        return zonedTime({ y: s.y, m: s.m, d: s.d - 1 }, 20 * 60, tz);
      case 'eve_21h':
        return zonedTime({ y: s.y, m: s.m, d: s.d - 1 }, 21 * 60, tz);
      case 'same_day_05h':
        return zonedTime({ y: s.y, m: s.m, d: s.d }, 5 * 60, tz);
    }
  }
  switch (prefs.nightShiftReminder) {
    case 'off':
      return null;
    case 'same_day_12h':
      return zonedTime({ y: s.y, m: s.m, d: s.d }, 12 * 60, tz);
    case 'same_day_15h':
      return zonedTime({ y: s.y, m: s.m, d: s.d }, 15 * 60, tz);
    case 'same_day_17h':
      return zonedTime({ y: s.y, m: s.m, d: s.d }, 17 * 60, tz);
  }
  return null;
}

/**
 * Quando avisar sobre um plantão. `null` = lembrete desligado (ou sem horário válido antes do plantão).
 * `userShifts` = plantões do usuário (para detectar a saída de um noturno). `opts.now` opcional evita datas passadas; `opts.tz` (padrão America/Sao_Paulo).
 */
export function computeShiftReminder(
  shift: Shift,
  prefs: NotificationPrefs,
  userShifts: Shift[],
  opts: { tz?: string; now?: Date } = {},
): Date | null {
  const { tz = DEFAULT_TZ, now } = opts;
  const base = baseReminder(shift, prefs, tz);
  if (!base) return null;
  const startMs = new Date(shift.startsAt).getTime();
  const others = userShifts.filter((s) => s.id !== shift.id);
  const wins = windowsAround(base, prefs, others, tz);

  let t = base;
  for (let i = 0; i < 6; i++) {
    const w = wins.find((x) => inside(t, x));
    if (!w) break;
    t = w.kind === 'postNight' && w.end.getTime() < startMs ? w.end : w.start;
  }
  if (now && t.getTime() < now.getTime()) {
    // não enviar no passado: tenta agora; se já passou do início do plantão, não há o que avisar
    t = now;
    const w = wins.find((x) => inside(t, x));
    if (w) t = w.end;
  }
  if (t.getTime() >= startMs) return null;
  return t;
}

/**
 * Quando entregar um aviso de evento (troca, extra, falta...). Imediato, mas se `createdAt` cair em silêncio
 * adia para o fim da janela — exceto `urgent && prefs.allowUrgent`.
 */
export function computeEventSendAt(
  createdAt: Date | string,
  prefs: NotificationPrefs,
  userShifts: Shift[],
  opts: { urgent?: boolean; tz?: string } = {},
): Date {
  const tz = opts.tz ?? DEFAULT_TZ;
  const created = typeof createdAt === 'string' ? new Date(createdAt) : createdAt;
  if (opts.urgent && prefs.allowUrgent) return created;
  const wins = windowsAround(created, prefs, userShifts, tz);
  let t = created;
  for (let i = 0; i < 6; i++) {
    const w = wins.find((x) => inside(t, x));
    if (!w) break;
    t = w.end;
  }
  return t;
}
