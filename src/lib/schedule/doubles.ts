import { formatHour, periodLabel, weekdayAbbr } from '../format';
import type { Shift } from '../types';

const HOUR = 3_600_000;
const t = (iso: string) => new Date(iso).getTime();
const WORKING = new Set(['scheduled', 'swapped']);

export interface Double {
  /** Primeiro e segundo plantão do par emendado (fim do primeiro == início do segundo). */
  first: Shift;
  second: Shift;
  /** Duração total CONTÍNUA da sequência a que o par pertence (24 para 07–19 + 19–07; 36 se houver um terceiro). */
  hours: number;
  /** Início da sequência contínua e fim dela (ISO). */
  startsAt: string;
  endsAt: string;
}

/**
 * Plantões emendados: plantões ativos (scheduled/swapped) do mesmo usuário em sequência sem intervalo (fim == início),
 * em qualquer grupo. Cancelado/falta/atestado são ignorados. Em encadeamentos (A→B→C) devolve um par por emenda
 * (A,B) e (B,C), ambos com `hours` = duração total da sequência.
 */
export function findDoubles(shifts: Shift[]): Double[] {
  const byUser = new Map<string, Shift[]>();
  for (const s of shifts) {
    if (!WORKING.has(s.status)) continue;
    byUser.set(s.assignedUserId, [...(byUser.get(s.assignedUserId) ?? []), s]);
  }
  const out: Double[] = [];
  for (const list of byUser.values()) {
    list.sort((a, b) => t(a.startsAt) - t(b.startsAt));
    let chain: Shift[] = [];
    const flush = () => {
      if (chain.length > 1) {
        const startsAt = chain[0]!.startsAt;
        const endsAt = chain[chain.length - 1]!.endsAt;
        const hours = (t(endsAt) - t(startsAt)) / HOUR;
        for (let i = 0; i < chain.length - 1; i++)
          out.push({ first: chain[i]!, second: chain[i + 1]!, hours, startsAt, endsAt });
      }
      chain = [];
    };
    for (const s of list) {
      if (chain.length && t(chain[chain.length - 1]!.endsAt) !== t(s.startsAt)) flush();
      chain.push(s);
    }
    flush();
  }
  return out.sort((a, b) => t(a.first.startsAt) - t(b.first.startsAt));
}

/** Primeira emenda da qual o plantão faz parte. */
export const doubleFor = (shiftId: string, doubles: Double[]): Double | undefined =>
  doubles.find((d) => d.first.id === shiftId || d.second.id === shiftId);

/** O dia (calendário local) tem algum plantão que começa nele e faz parte de uma emenda? */
export function isDoubleDay(date: Date, doubles: Double[]): boolean {
  const k = date.toDateString();
  return doubles.some(
    (d) => new Date(d.first.startsAt).toDateString() === k || new Date(d.second.startsAt).toDateString() === k,
  );
}

/** Id provisório do plantão simulado em `previewDouble`. */
export const CANDIDATE_ID = '__candidate__';

/** A emenda que `candidate` formaria se fosse adicionado aos plantões do usuário (ex.: ao aceitar um extra/troca). */
export function previewDouble(
  userShifts: Shift[],
  candidate: Pick<Shift, 'groupId' | 'assignedUserId' | 'startsAt' | 'endsAt' | 'period'>,
): Double | undefined {
  const id = CANDIDATE_ID;
  const c: Shift = { ...candidate, id, originalUserId: candidate.assignedUserId, kind: 'extra', status: 'scheduled' };
  return doubleFor(id, findDoubles([...userShifts.filter((s) => s.assignedUserId === candidate.assignedUserId), c]));
}

/**
 * Ids dos plantões que fazem parte de alguma emenda (de qualquer usuário, qualquer grupo). Serve à visão do gerente:
 * "esta pessoa tem plantões emendados neste turno", sem expor onde é o outro plantão (grupo, turno ou horário).
 */
export const doubleShiftIds = (shifts: Shift[]): Set<string> =>
  new Set(findDoubles(shifts).flatMap((d) => [d.first.id, d.second.id]));

/** Plantões ativos do usuário que encostam (fim == início) em [startsAt, endsAt): os vizinhos que formariam emenda. */
export function adjacentShifts(
  shifts: Shift[],
  slot: { userId: string; startsAt: Date | string; endsAt: Date | string },
): Shift[] {
  const s = new Date(slot.startsAt).getTime();
  const e = new Date(slot.endsAt).getTime();
  return shifts.filter(
    (x) => x.assignedUserId === slot.userId && WORKING.has(x.status) && (t(x.endsAt) === s || t(x.startsAt) === e),
  );
}

/** "24h" (horas inteiras; fracionadas com 1 casa). */
export const doubleHoursLabel = (hours: number) =>
  `${Number.isInteger(hours) ? hours : hours.toFixed(1).replace('.', ',')}h`;

/**
 * Aviso em linguagem simples para quem vai aceitar um plantão que emenda com outro dele (sem jargão):
 * outro = "seu plantão diurno"; seguidas = "24h seguidas, de sex 07h até sáb 07h".
 */
export function doubleWarning(d: Double, newShiftId = CANDIDATE_ID): { outro: string; seguidas: string } {
  const other = d.first.id === newShiftId ? d.second : d.first;
  const when = (iso: string) => `${weekdayAbbr(iso)} ${formatHour(iso)}`;
  return {
    outro: `seu plantão ${periodLabel(other.period).toLowerCase()}`,
    seguidas: `${doubleHoursLabel(d.hours)} seguidas, de ${when(d.startsAt)} até ${when(d.endsAt)}`,
  };
}
