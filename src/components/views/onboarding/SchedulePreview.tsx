'use client';

import { useState } from 'react';
import { addMonths, format, isSameDay, startOfDay, startOfMonth } from 'date-fns';
import { Ban, CheckCircle2, ChevronDown, Info } from 'lucide-react';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { useMockStore } from '@/lib/mock/store';
import { groupColorVars } from '@/lib/ui/colors';
import { periodLabel, weekdayAbbr } from '@/lib/format';
import { isAvailable, type UnavailableReason } from '@/lib/schedule/availability';
import { doubleHoursLabel } from '@/lib/schedule/doubles';
import { generateShifts } from '@/lib/schedule/generate';
import type { Group, MockState, SchedulePattern, Shift } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface PreviewConflict {
  shift: Shift;
  reason: UnavailableReason;
  text: string;
  /** Nome do grupo do plantão que bate (só em 'overlap'). */
  otherGroup?: string;
}
export interface PreviewResult {
  shifts: Shift[];
  /** Tudo que impede ou merece atenção (sobreposição, compromisso, falta). */
  conflicts: PreviewConflict[];
  /** Sobreposição real de horário com plantão existente: bloqueia a confirmação. */
  blocking: PreviewConflict[];
  /** Plantões emendados em outro (dobra): só informativo. */
  doubles: PreviewConflict[];
  conflictIds: Set<string>;
}

const WORKING = new Set(['scheduled', 'swapped']);
const ms = (s: string) => new Date(s).getTime();

/**
 * Gera os plantões do padrão proposto (até o início do mês +2) e confere cada um contra o estado do usuário
 * em TODOS os grupos. Os plantões futuros da escala ativa do mesmo grupo (que serão substituídos ao salvar)
 * são ignorados, para não acusar coincidência com o próprio padrão.
 */
export function computePreview(state: MockState, userId: string, group: Group, pattern: SchedulePattern, now: Date): PreviewResult {
  const from = startOfDay(now);
  const to = startOfMonth(addMonths(now, 2));
  const shifts = generateShifts(pattern, group, from, to);

  const replaced = new Set(state.patterns.filter((p) => p.userId === userId && p.groupId === group.id && p.active).map((p) => p.id));
  const ignore = state.shifts
    .filter((s) => s.scheduleId && replaced.has(s.scheduleId) && s.status === 'scheduled' && ms(s.startsAt) >= now.getTime())
    .map((s) => s.id);
  const ignoreSet = new Set(ignore);
  const rest = group.minRestHours;
  const groupName = (id: string) => state.groups.find((g) => g.id === id)?.name ?? 'outro grupo';

  const conflicts: PreviewConflict[] = [];
  const doubles: PreviewConflict[] = [];
  const touching = (sh: Shift) => {
    const s0 = ms(sh.startsAt);
    const e0 = ms(sh.endsAt);
    return state.shifts.find((x) => x.assignedUserId === userId && WORKING.has(x.status) && !ignoreSet.has(x.id) && (ms(x.endsAt) === s0 || ms(x.startsAt) === e0));
  };
  for (const sh of shifts) {
    if (ms(sh.startsAt) < now.getTime()) continue;
    const r = isAvailable(userId, sh.startsAt, sh.endsAt, state, rest, { ignoreShiftIds: ignore });
    if (r.ok) {
      if (r.warnings?.includes('double')) {
        const o = touching(sh);
        const h = o ? (Math.max(ms(sh.endsAt), ms(o.endsAt)) - Math.min(ms(sh.startsAt), ms(o.startsAt))) / 3_600_000 : 24;
        doubles.push({ shift: sh, reason: 'rest', text: `dobra de ${doubleHoursLabel(h)}: emenda com plantão${o ? ' no grupo ' + groupName(o.groupId) : ''}` });
      }
      continue;
    }
    if (!r.reason) continue;
    const s0 = ms(sh.startsAt);
    const e0 = ms(sh.endsAt);
    const mine = state.shifts.filter((x) => x.assignedUserId === userId && WORKING.has(x.status) && !ignoreSet.has(x.id));
    let text = '';
    let otherGroup: string | undefined;
    if (r.reason === 'overlap') {
      const o = mine.find((x) => s0 < ms(x.endsAt) && ms(x.startsAt) < e0);
      otherGroup = o ? groupName(o.groupId) : undefined;
      text = `bate com seu plantão${o ? ' no grupo ' + groupName(o.groupId) : ''}`;
    } else if (r.reason === 'personal') {
      text = 'você tem um compromisso na agenda';
    } else {
      text = 'há uma falta ou atestado registrado';
    }
    conflicts.push({ shift: sh, reason: r.reason, text, otherGroup });
  }
  return {
    shifts, conflicts, doubles,
    blocking: conflicts.filter((c) => c.reason === 'overlap'),
    conflictIds: new Set([...conflicts, ...doubles].map((c) => c.shift.id)),
  };
}

/** "05/12 — você também tem plantão no Pronto-Socorro" */
export function conflictLine(c: PreviewConflict) {
  const d = new Date(c.shift.startsAt);
  return `${format(d, 'dd/MM')} (${weekdayAbbr(d)}, ${periodLabel(c.shift.period).toLowerCase()}) — ${c.text}`;
}

export function SchedulePreview({ preview, now }: { preview: PreviewResult; now: Date }) {
  const { state } = useMockStore();
  const [open, setOpen] = useState(false);
  const months = [startOfMonth(now), startOfMonth(addMonths(now, 1))];
  const renderDay = (date: Date) => {
    const todays = preview.shifts.filter((s) => isSameDay(new Date(s.startsAt), date));
    if (todays.length === 0) return null;
    return todays.map((s) => <ShiftChip key={s.id} shift={s} label="cell" colorBy="group" groupColor={state.groups.find((g) => g.id === s.groupId)?.color} className="self-start" />);
  };
  const getDayMarks = (date: Date) => {
    const todays = preview.shifts.filter((sh) => isSameDay(new Date(sh.startsAt), date));
    const labelled = new Set<string>();
    return todays.flatMap((sh) => {
      const g = state.groups.find((x) => x.id === sh.groupId);
      if (!g) return [];
      const n = todays.filter((x) => x.groupId === g.id).length;
      const first = !labelled.has(g.id);
      labelled.add(g.id);
      return [{ key: sh.id, color: groupColorVars(g.color).strong, label: first ? `${n} ${n === 1 ? 'plantão' : 'plantões'} na ${g.name}` : '' }];
    });
  };
  const blocking = preview.blocking;
  const soft = [...preview.conflicts.filter((c) => c.reason !== 'overlap'), ...preview.doubles].sort((x, y) => x.shift.startsAt.localeCompare(y.shift.startsAt));
  const n = soft.length;
  const otherGroups = [...new Set(blocking.map((c) => c.otherGroup).filter(Boolean))] as string[];
  const where = otherGroups.length ? `${otherGroups.length === 1 ? 'no grupo ' : 'nos grupos '}${otherGroups.join(' e ')}` : 'em outro grupo';

  return (
    <div className="space-y-4">
      <div className="grid gap-6 lg:grid-cols-2">
        {months.map((m) => (
          <MonthGrid key={m.toISOString()} defaultMonth={m} today={startOfDay(now)} renderDay={renderDay} getDayMarks={getDayMarks} cellClassName="min-h-[3.5rem]" />
        ))}
      </div>
      {blocking.length > 0 ? (
        <div role="alert" className="rounded-xl border p-3 text-sm tone-critical">
          <p className="flex items-start gap-2 font-semibold">
            <Ban className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              {blocking.length === 1 ? 'Em 1 dia' : `Em ${blocking.length} dias`} essa escala bate no mesmo horário de plantões que você já tem {where}
            </span>
          </p>
          <ul className="num mt-2 max-h-44 space-y-1 overflow-auto pl-6">
            {blocking.map((c) => (
              <li key={c.shift.id}>{conflictLine(c)}</li>
            ))}
          </ul>
          <p className="mt-2 pl-6 font-medium">Escolha outra turma ou outro turno.</p>
        </div>
      ) : null}
      {blocking.length === 0 && n === 0 ? (
        <p role="status" className="flex items-center gap-2 rounded-xl border p-3 text-sm tone-ok">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden />
          Nenhuma coincidência com outros compromissos nos próximos dois meses.
        </p>
      ) : null}
      {n > 0 ? (
        <div role="status" className="rounded-xl border tone-warn">
          <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
            className="flex min-h-11 w-full items-center gap-2 p-3 text-left text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <Info className="size-4 shrink-0" aria-hidden />
            <span className="flex-1">{n === 1 ? '1 dia merece atenção' : `${n} dias merecem atenção`} (compromissos e dobras)</span>
            <ChevronDown className={cn('size-4 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden />
          </button>
          <p className="px-3 pb-3 text-sm">Isso não impede a confirmação; você pode resolver com uma troca depois.</p>
          {open ? (
            <div className="px-3 pb-3 text-sm">
              <ul className="num space-y-1">
                {soft.map((c) => (
                  <li key={c.shift.id}>{conflictLine(c)}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
