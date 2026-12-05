import { addMonths, startOfDay } from 'date-fns';
import { generateShifts } from '../../schedule/generate';
import { isAvailable } from '../../schedule/availability';
import type { MockState, PatternDraft, SchedulePattern } from '../../types';
import { CURRENT_USER_ID, SEED_FROM, SEED_TO } from '../seed';
import { nowDate } from './base';

export interface CreatePatternInput extends PatternDraft {
  userId?: string;
  groupId: string;
}
/** Janela de geração dos plantões de uma regra: de min(SEED_FROM, âncora) até max(SEED_TO, âncora + 4 meses, hoje + 4 meses). */
export function patternWindow(anchorStart: string, nowD: Date): { from: Date; to: Date } {
  const anchor = new Date(anchorStart);
  const today = startOfDay(nowD);
  return {
    from: new Date(Math.min(SEED_FROM.getTime(), anchor.getTime())),
    to: new Date(Math.max(SEED_TO.getTime(), addMonths(anchor, 4).getTime(), addMonths(today, 4).getTime())),
  };
}

/** Cria o padrao e gera os plantoes ate SEED_TO. Desativa padroes anteriores do mesmo usuario/grupo e remove seus plantoes futuros ainda agendados. */
export function createPattern(s: MockState, id: string, input: CreatePatternInput): MockState {
  const group = s.groups.find((g) => g.id === input.groupId);
  if (!group) return s;
  const userId = input.userId ?? CURRENT_USER_ID;
  const nowD = nowDate();
  const today = startOfDay(nowD);
  const anchorStart = input.anchorStart ?? today.toISOString();
  const pattern: SchedulePattern = {
    id,
    userId,
    groupId: input.groupId,
    kind: input.kind,
    parity: input.parity,
    weekdays: input.weekdays,
    startTime: input.startTime,
    anchorStart,
    dutyHours: input.dutyHours,
    cycleHours: input.cycleHours ?? 24,
    label: input.label,
    active: true,
  };
  const old = new Set(
    s.patterns.filter((p) => p.userId === userId && p.groupId === input.groupId && p.active).map((p) => p.id),
  );
  const now = nowD.getTime();
  const { from, to } = patternWindow(anchorStart, nowD);
  const kept = s.shifts.filter(
    (x) =>
      !(x.scheduleId && old.has(x.scheduleId) && x.status === 'scheduled' && new Date(x.startsAt).getTime() >= now),
  );
  // Nunca gera plantão que se sobreponha a outro já atribuído ao usuário (em qualquer grupo).
  const fresh = generateShifts(pattern, group, from, to).filter(
    (x) =>
      !s.shifts.some((y) => y.id === x.id) &&
      isAvailable({ userId, startsAt: x.startsAt, endsAt: x.endsAt }, { ...s, shifts: kept }).reason !== 'overlap',
  );
  return {
    ...s,
    patterns: [...s.patterns.map((p) => (old.has(p.id) ? { ...p, active: false } : p)), pattern],
    shifts: [...kept, ...fresh],
  };
}
