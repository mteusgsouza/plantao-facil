// Tempo e fusos para a sincronização com o Google Agenda (A-18). Puro: roda no Deno (Edge Function) e no Vitest.
// Janela de sincronização = a mesma de `src/lib/schedule/window.ts` (A-12): do começo do mês anterior até hoje + 4 meses.

export const DEFAULT_TZ = 'America/Sao_Paulo';
const MONTHS_AHEAD = 4;

/** Fuso IANA válido; qualquer outro valor vira o padrão do app. */
export function safeTz(tz: string | null | undefined): string {
  if (!tz) return DEFAULT_TZ;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TZ;
  }
}

/** Diferença (ms) entre a hora de parede em `tz` e UTC no instante `date`. */
function offsetMs(date: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(date);
  const n = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const wall = Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second'));
  return wall - Math.floor(date.getTime() / 1000) * 1000;
}

/** Instante em que a hora de parede `y-m-d h:mi` (mês 1–12) acontece em `tz`. */
export function zonedTime(args: { y: number; m: number; d: number; h?: number; mi?: number; tz: string }): Date {
  const { y, m, d, h = 0, mi = 0, tz } = args;
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const first = offsetMs(new Date(guess), tz);
  const t = guess - first;
  const second = offsetMs(new Date(t), tz);
  return new Date(second === first ? t : guess - second);
}

/** Meia-noite de `YYYY-MM-DD` em `tz` (datas de evento de dia inteiro do Google). */
export function zonedMidnight(date: string, tz: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return zonedTime({ y, m, d, tz });
}

/** Ano, mês (1–12) e dia da data de `date` em `tz`. */
function wallDate(date: Date, tz: string): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(date)
    .split('-')
    .map(Number);
  return { y: parts[0], m: parts[1], d: parts[2] };
}

export interface SyncWindow {
  /** Começo do mês anterior ao de `now` (no fuso). */
  from: Date;
  /** `now` + 4 meses. */
  to: Date;
}

export function syncWindow(now: Date, tzInput?: string | null): SyncWindow {
  const tz = safeTz(tzInput);
  const { y, m } = wallDate(now, tz);
  const prev = m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 };
  const to = new Date(now.getTime());
  to.setUTCMonth(to.getUTCMonth() + MONTHS_AHEAD);
  return { from: zonedTime({ ...prev, d: 1, tz }), to };
}
