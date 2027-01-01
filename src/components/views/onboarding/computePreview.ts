import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  max,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { formatSpan, periodLabel, weekdayAbbr } from '@/lib/format';
import { isAvailable, type UnavailableReason } from '@/lib/schedule/availability';
import { personalEventLabel } from '@/lib/schedule/personalNotice';
import { doubleHoursLabel } from '@/lib/schedule/doubles';
import { generateShifts } from '@/lib/schedule/generate';
import { whereLabel } from '@/lib/schedule/placeLabel';
import type { Group, MockState, Period, PersonalEvent, SchedulePattern, Shift } from '@/lib/types';

export interface PreviewConflict {
  shift: Shift;
  reason: UnavailableReason | 'personal';
  text: string;
  /** Nome do grupo (ou da escala pessoal) do plantão que bate (só em 'overlap'). */
  otherGroup?: string;
  /** O plantão que bate é de uma escala pessoal (P-09). */
  otherPersonal?: boolean;
}
/** Plantão novo que emenda (fim == início) com um plantão de outro grupo do usuário. */
export interface PreviewDouble {
  shift: Shift;
  /** Duração da sequência formada pelo par (h). */
  hours: number;
  otherGroup: string;
  /** O vizinho é de uma escala pessoal (P-09). */
  otherPersonal?: boolean;
  otherPeriod: Period;
}
export interface PreviewResult {
  shifts: Shift[];
  /** Tudo que merece atenção (sobreposição, compromisso, falta). */
  conflicts: PreviewConflict[];
  /** Sobreposição real de horário com plantão existente. */
  overlaps: PreviewConflict[];
  /** A sobreposição impede salvar: só em escala de grupo (P-05). Na escala pessoal é aviso (P-09). */
  blocked: boolean;
  /** Emendas com plantão do MESMO grupo (raras, ex. 24h seguidas no mesmo hospital): aviso informativo âmbar. */
  doubles: PreviewConflict[];
  /** Emendas com plantão de OUTRO grupo (rotina): resumo neutro, ver `summarizeDoubles`. */
  crossDoubles: PreviewDouble[];
  conflictIds: Set<string>;
  /**
   * Escala de grupo que bate com a escala pessoal (P-09): não bloqueia (quase sempre é a mesma escala); a pessoa encerra
   * a pessoal depois que o gerente aprovar. `count` = plantões novos que batem; `names` = escalas pessoais envolvidas.
   */
  personalOverlap: { count: number; names: string[] };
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

/** Texto e "onde" de um conflito: sobreposição com o plantão vizinho (grupo ou escala pessoal) ou falta/atestado. */
function describeConflict(
  reason: UnavailableReason,
  sh: Shift,
  mine: Shift[],
  groupOf: (id: string) => Group | undefined,
): Pick<PreviewConflict, 'text' | 'otherGroup' | 'otherPersonal'> {
  if (reason !== 'overlap') return { text: 'há uma falta ou atestado registrado' };
  const other = mine.find((x) => ms(sh.startsAt) < ms(x.endsAt) && ms(x.startsAt) < ms(sh.endsAt));
  const g = other ? groupOf(other.groupId) : undefined;
  const name = g?.name ?? 'outro grupo';
  return {
    // O horário do outro plantão explica o choque (ex.: um 24h de 20h a 20h pega o dia seguinte inteiro).
    text: other
      ? `bate com seu plantão de ${formatSpan(other.startsAt, other.endsAt)} ${whereLabel([{ name, personal: g?.personal }])}`
      : 'bate com seu plantão',
    otherGroup: other ? name : undefined,
    otherPersonal: other ? !!g?.personal : undefined,
  };
}

const touches = (a: Shift, b: Shift) => ms(a.startsAt) < ms(b.endsAt) && ms(b.startsAt) < ms(a.endsAt);

/** Plantões pessoais ativos e futuros da pessoa, quando a escala nova é de um grupo de equipe (senão nenhum). */
function personalShiftsFor({ state, userId, group, now }: Omit<PreviewInput, 'pattern'>): Shift[] {
  if (group.personal) return [];
  const personal = new Set(state.groups.filter((g) => g.personal).map((g) => g.id));
  return state.shifts.filter(
    (x) =>
      personal.has(x.groupId) && x.assignedUserId === userId && WORKING.has(x.status) && ms(x.endsAt) > now.getTime(),
  );
}

function personalOverlapOf(shifts: Shift[], personal: Shift[], state: MockState, now: Date) {
  const names = new Set<string>();
  let count = 0;
  for (const sh of shifts) {
    if (ms(sh.startsAt) < now.getTime()) continue;
    const hit = personal.find((p) => touches(sh, p));
    if (!hit) continue;
    count++;
    names.add(state.groups.find((g) => g.id === hit.groupId)?.name ?? '');
  }
  return { count, names: [...names].filter(Boolean) };
}

/**
 * Plantões da escala proposta nas semanas do mês mostrado (a partir de hoje). A prévia anda por qualquer mês; só a
 * conferência de `computePreview` é limitada.
 */
export function previewMonthShifts({ group, pattern, now }: Omit<PreviewInput, 'state' | 'userId'>, month: Date) {
  const from = max([startOfDay(now), startOfWeek(startOfMonth(month), { weekStartsOn: 1 })]);
  return generateShifts(pattern, group, from, addDays(endOfWeek(endOfMonth(month), { weekStartsOn: 1 }), 1));
}

/**
 * Gera os plantões do padrão proposto (até o início do mês +2) e confere cada um contra o estado do usuário
 * em TODOS os grupos. Os plantões futuros da escala ativa do mesmo grupo (que serão substituídos ao salvar)
 * são ignorados, para não acusar coincidência com o próprio padrão. Numa escala de grupo, os plantões da escala pessoal
 * também (P-09): eles só geram o aviso `personalOverlap`.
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
  // Escala de grupo nova: a pessoal não bloqueia (vira só o aviso `personalOverlap`).
  const personal = personalShiftsFor({ state, userId, group, now });
  ignore.push(...personal.map((s) => s.id));
  const ignoreSet = new Set(ignore);
  const rest = group.minRestHours;
  const groupName = (id: string) => state.groups.find((g) => g.id === id)?.name ?? 'outro grupo';
  const isPersonal = (id: string) => !!state.groups.find((g) => g.id === id)?.personal;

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
          crossDoubles.push({
            shift: sh,
            hours,
            otherGroup: groupName(o.groupId),
            otherPersonal: isPersonal(o.groupId),
            otherPeriod: o.period,
          });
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
    const mine = state.shifts.filter(
      (x) => x.assignedUserId === userId && WORKING.has(x.status) && !ignoreSet.has(x.id),
    );
    const info = describeConflict(r.reason, sh, mine, (id) => state.groups.find((g) => g.id === id));
    conflicts.push({ shift: sh, reason: r.reason, ...info });
  }
  const overlaps = conflicts.filter((c) => c.reason === 'overlap');
  return {
    shifts,
    conflicts,
    doubles,
    crossDoubles,
    overlaps,
    blocked: !group.personal && overlaps.length > 0,
    conflictIds: new Set([...conflicts, ...doubles, ...crossDoubles].map((c) => c.shift.id)),
    personalOverlap: personalOverlapOf(shifts, personal, state, now),
  };
}

/** "05/12 — você também tem plantão no Pronto-Socorro" */
export function conflictLine(c: PreviewConflict) {
  const d = new Date(c.shift.startsAt);
  return `${format(d, 'dd/MM')} (${weekdayAbbr(d)}, ${periodLabel(c.shift.period).toLowerCase()}) — ${c.text}`;
}
