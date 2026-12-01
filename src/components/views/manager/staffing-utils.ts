import { addDays, endOfMonth, format, startOfDay, startOfMonth } from 'date-fns';
import { hhmmToMinutes } from '@/lib/format';
import { staffingForDay, type StaffingSlot } from '@/lib/mock/selectors';
import type { Group, MockState, Period } from '@/lib/types';

export const PERIODS: Period[] = ['day', 'night'];
export const dateKey = (d: Date) => format(d, 'yyyy-MM-dd');

export interface StaffingKpi {
  ok: number;
  warn: number;
  critical: number;
  extrasOpen: number;
  absences: number;
}

/** Indicadores do mês: turnos por nível de lotação, extras sem preencher, faltas e atestados. */
export function staffingKpi(state: MockState, groupId: string, days: Date[], month: Date): StaffingKpi {
  const c = { ok: 0, warn: 0, critical: 0 };
  for (const d of days) {
    const st = staffingForDay(state, groupId, d);
    c[st.day.level]++;
    c[st.night.level]++;
  }
  const a = startOfMonth(month).getTime();
  const b = endOfMonth(month).getTime();
  const inMonth = (iso: string) => {
    const t = new Date(iso).getTime();
    return t >= a && t <= b;
  };
  const extrasOpen = state.extras.filter(
    (x) =>
      x.groupId === groupId && inMonth(x.startsAt) && x.invites.filter((i) => i.status === 'accepted').length < x.slots,
  ).length;
  const absences = state.shifts.filter(
    (s) => s.groupId === groupId && inMonth(s.startsAt) && (s.status === 'absent' || s.status === 'medical_leave'),
  ).length;
  return { ...c, extrasOpen, absences };
}

export interface NeedyShift {
  date: Date;
  period: Period;
  slot: StaffingSlot;
}

/** Próximos turnos com falta de gente (a partir de agora, até 60 dias, no máximo 8). */
export function needyShifts(state: MockState, group: Group, now: Date): NeedyShift[] {
  const out: NeedyShift[] = [];
  const today = startOfDay(now);
  for (let i = 0; i < 60 && out.length < 8; i++) {
    const date = addDays(today, i);
    const st = staffingForDay(state, group.id, date);
    for (const p of PERIODS) {
      const startMin = hhmmToMinutes(p === 'day' ? group.dayStart : group.nightStart);
      const startAt = date.getTime() + startMin * 60000;
      if (startAt < now.getTime()) continue;
      if (st[p].level !== 'ok') out.push({ date, period: p, slot: st[p] });
    }
  }
  return out;
}
