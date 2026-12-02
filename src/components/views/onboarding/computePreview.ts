import { addMonths, format, startOfDay, startOfMonth } from 'date-fns';
import { periodLabel, weekdayAbbr } from '@/lib/format';
import { isAvailable, type UnavailableReason } from '@/lib/schedule/availability';
import { personalEventLabel } from '@/lib/schedule/personalNotice';
import { doubleHoursLabel } from '@/lib/schedule/doubles';
import { generateShifts } from '@/lib/schedule/generate';
import type { Group, MockState, Period, PersonalEvent, SchedulePattern, Shift } from '@/lib/types';

export interface PreviewConflict {
  shift: Shift;
  reason: UnavailableReason | 'personal';
  text: string;
  /** Nome do grupo do plantão que bate (só em 'overlap'). */
  otherGroup?: string;
}
/** Plantão novo que emenda (fim == início) com um plantão de outro grupo do usuário. */
export interface PreviewDouble {
  shift: Shift;
  /** Duração da sequência formada pelo par (h). */
  hours: number;
  otherGroup: string;
  otherPeriod: Period;
}
export interface PreviewResult {
  shifts: Shift[];
  /** Tudo que impede ou merece atenção (sobreposição, compromisso, falta). */
  conflicts: PreviewConflict[];
  /** Sobreposição real de horário com plantão existente: bloqueia a confirmação. */
  blocking: PreviewConflict[];
  /** Emendas com plantão do MESMO grupo (raras, ex. 24h seguidas no mesmo hospital): aviso informativo âmbar. */
  doubles: PreviewConflict[];
  /** Emendas com plantão de OUTRO grupo (rotina): resumo neutro, ver `summarizeDoubles`. */
  crossDoubles: PreviewDouble[];
  conflictIds: Set<string>;
}

export interface PreviewInput {
  state: MockState;
  userId: string;
  group: Group;
  pattern: SchedulePattern;
  now: Date;
}

const WORKING = new Set(['scheduled', 'swapped']);
const ms = (s: string) => new Date(s).getTime();
/** Aviso (não bloqueia): o próprio usuário tem compromisso pessoal no horário do plantão. */
const personalText = (ev: PersonalEvent) => `você tem um compromisso pessoal nesse horário: ${personalEventLabel(ev)}`;
/** Horas da sequência contínua formada por dois plantões emendados. */
const spanHours = (a: Shift, b: Shift) =>
  (Math.max(ms(a.endsAt), ms(b.endsAt)) - Math.min(ms(a.startsAt), ms(b.startsAt))) / 3_600_000;

/**
 * Gera os plantões do padrão proposto (até o início do mês +2) e confere cada um contra o estado do usuário
 * em TODOS os grupos. Os plantões futuros da escala ativa do mesmo grupo (que serão substituídos ao salvar)
 * são ignorados, para não acusar coincidência com o próprio padrão.
 */
export function computePreview({ state, userId, group, pattern, now }: PreviewInput): PreviewResult {
  const from = startOfDay(now);
  const to = startOfMonth(addMonths(now, 2));
  const shifts = generateShifts(pattern, group, from, to);

  const replaced = new Set(
    state.patterns.filter((p) => p.userId === userId && p.groupId === group.id && p.active).map((p) => p.id),
  );
  const ignore = state.shifts
    .filter(
      (s) => s.scheduleId && replaced.has(s.scheduleId) && s.status === 'scheduled' && ms(s.startsAt) >= now.getTime(),
    )
    .map((s) => s.id);
  const ignoreSet = new Set(ignore);
  const rest = group.minRestHours;
  const groupName = (id: string) => state.groups.find((g) => g.id === id)?.name ?? 'outro grupo';

  const conflicts: PreviewConflict[] = [];
  const doubles: PreviewConflict[] = [];
  const crossDoubles: PreviewDouble[] = [];
  const touching = (sh: Shift) => {
    const s0 = ms(sh.startsAt);
    const e0 = ms(sh.endsAt);
    return state.shifts.find(
      (x) =>
        x.assignedUserId === userId &&
        WORKING.has(x.status) &&
        !ignoreSet.has(x.id) &&
        (ms(x.endsAt) === s0 || ms(x.startsAt) === e0),
    );
  };
  for (const sh of shifts) {
    if (ms(sh.startsAt) < now.getTime()) continue;
    const r = isAvailable({ userId, startsAt: sh.startsAt, endsAt: sh.endsAt }, state, {
      minRestHours: rest,
      ignoreShiftIds: ignore,
      includePersonal: true,
    });
    if (r.ok) {
      const ev = r.personalConflicts?.[0];
      if (ev) conflicts.push({ shift: sh, reason: 'personal', text: personalText(ev) });
      if (r.warnings?.includes('double')) {
        const o = touching(sh);
        const hours = o ? spanHours(sh, o) : 24;
        if (o && o.groupId !== group.id) {
          crossDoubles.push({ shift: sh, hours, otherGroup: groupName(o.groupId), otherPeriod: o.period });
        } else {
          doubles.push({
            shift: sh,
            reason: 'rest',
            text: `emenda com outro plantão do grupo: ${doubleHoursLabel(hours)} seguidas`,
          });
        }
      }
      continue;
    }
    if (!r.reason) continue;
    const s0 = ms(sh.startsAt);
    const e0 = ms(sh.endsAt);
    const mine = state.shifts.filter(
      (x) => x.assignedUserId === userId && WORKING.has(x.status) && !ignoreSet.has(x.id),
    );
    let text = '';
    let otherGroup: string | undefined;
    if (r.reason === 'overlap') {
      const o = mine.find((x) => s0 < ms(x.endsAt) && ms(x.startsAt) < e0);
      otherGroup = o ? groupName(o.groupId) : undefined;
      text = `bate com seu plantão${o ? ' no grupo ' + groupName(o.groupId) : ''}`;
    } else {
      text = 'há uma falta ou atestado registrado';
    }
    conflicts.push({ shift: sh, reason: r.reason, text, otherGroup });
  }
  return {
    shifts,
    conflicts,
    doubles,
    crossDoubles,
    blocking: conflicts.filter((c) => c.reason === 'overlap'),
    conflictIds: new Set([...conflicts, ...doubles, ...crossDoubles].map((c) => c.shift.id)),
  };
}

/** "05/12 — você também tem plantão no Pronto-Socorro" */
export function conflictLine(c: PreviewConflict) {
  const d = new Date(c.shift.startsAt);
  return `${format(d, 'dd/MM')} (${weekdayAbbr(d)}, ${periodLabel(c.shift.period).toLowerCase()}) — ${c.text}`;
}
