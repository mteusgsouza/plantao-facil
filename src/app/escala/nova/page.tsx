'use client';

import { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { addDays, format, startOfDay } from 'date-fns';
import { CalendarPlus, ChevronRight, Info } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import {
  isCycleType, OptionCard, resolveCycle, ScalePicker, StartPicker, WeekdayPicker, type ScaleValue, type StartKind,
} from '@/components/views/onboarding/PatternPicker';
import { computePreview, SchedulePreview } from '@/components/views/onboarding/SchedulePreview';
import { StepIndicator } from '@/components/views/onboarding/StepIndicator';
import { firstName, formatHour, periodLabel, weekdayAbbr } from '@/lib/format';
import { groupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { cyclePhases, generateShifts } from '@/lib/schedule/generate';
import type { SchedulePattern } from '@/lib/types';

type StepId = 'group' | 'type' | 'shift' | 'adjust' | 'review';
const STEP_LABEL: Record<StepId, string> = { group: 'Grupo', type: 'Tipo de escala', shift: 'Turno', adjust: 'Ajuste', review: 'Revisar' };
const TITLE: Record<StepId, string> = {
  group: 'Em qual grupo você trabalha?',
  type: 'Como é a sua escala?',
  shift: 'Qual é o seu turno?',
  adjust: 'Ajuste da escala',
  review: 'Revise e confirme',
};

const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const hhmmOf = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
const hourLabel = (mins: number) => formatHour(new Date(2000, 0, 1, Math.floor(mins / 60) % 24, mins % 60));
const dayLabel = (d: Date) => `${weekdayAbbr(d)} ${format(d, 'dd')}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Loading() {
  return (
    <main className="mx-auto w-full max-w-xl p-4">
      <div className="h-8 w-48 animate-pulse rounded bg-muted" />
      <div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" />
    </main>
  );
}

export default function NovaEscalaPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Wizard />
    </Suspense>
  );
}

function Wizard() {
  const { state, hydrated, now, currentUserId, activeGroupId, setActiveGroupId, createPattern } = useMockStore();
  const router = useRouter();
  const fromOnboarding = useSearchParams().get('from') === 'onboarding';
  const groups = useMemo(() => groupsForUser(state, currentUserId), [state, currentUserId]);

  const [stepId, setStepId] = useState<StepId>('group');
  const [pickedGroup, setPickedGroup] = useState<string | null>(null);
  const [scale, setScale] = useState<ScaleValue | null>(null);
  const [startKind, setStartKind] = useState<StartKind | null>(null);
  const [otherTime, setOtherTime] = useState('08:00');
  const [otherDuration, setOtherDuration] = useState(12);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [phase, setPhase] = useState<number | null>(null);

  const needsGroup = groups.length > 1 && !fromOnboarding;
  const group = needsGroup
    ? groups.find((g) => g.id === pickedGroup)
    : groups.find((g) => g.id === (fromOnboarding ? activeGroupId : undefined)) ?? groups[0];

  const type = scale?.type;
  const cycle = scale ? resolveCycle(scale) : null;
  const isCycle = !!type && isCycleType(type);
  const needsAdjust = !!type && type !== 'even' && type !== 'odd';

  const steps: StepId[] = [
    ...(needsGroup ? (['group'] as const) : []),
    'type', 'shift',
    ...(needsAdjust ? (['adjust'] as const) : []),
    'review',
  ];
  const current: StepId = steps.includes(stepId) ? stepId : steps[0]!;
  const idx = steps.indexOf(current);

  // ---- turno
  const startTime = !group || !startKind ? null
    : startKind === 'day' ? group.dayStart : startKind === 'night' ? group.nightStart : otherTime;
  const dutyHours = isCycle ? cycle?.dutyHours ?? 0 : startKind === 'other' ? otherDuration : 12;
  const shiftValid = !!startTime && /^\d{2}:\d{2}$/.test(startTime) && dutyHours >= 1 && dutyHours <= 48
    && (!isCycle || (cycle ? cycle.cycleHours >= cycle.dutyHours && cycle.cycleHours <= 480 : false));
  const shiftText = !startTime ? '' : `${periodLabel(startKind === 'other' ? (hhmmOf(startTime) >= hhmmOf(group!.dayStart) && hhmmOf(startTime) < hhmmOf(group!.nightStart) ? 'day' : 'night') : startKind === 'day' ? 'day' : 'night')} ${hourLabel(hhmmOf(startTime))}–${hourLabel(hhmmOf(startTime) + dutyHours * 60)}`;

  // ---- fases (só ciclos)
  const phaseAnchors = useMemo(
    () => (isCycle && cycle && startTime && shiftValid ? cyclePhases(cycle.cycleHours, startTime, now) : []),
    [isCycle, cycle, startTime, shiftValid, now],
  );
  const patternFor = (anchor: Date | null): SchedulePattern | null => {
    if (!group || !type || !startTime || !shiftValid) return null;
    const base = { id: 'preview', userId: currentUserId, groupId: group.id, startTime, dutyHours, active: true };
    if (type === 'even' || type === 'odd') {
      return { ...base, kind: 'parity', parity: type, anchorStart: startOfDay(now).toISOString(), cycleHours: 24, label: type === 'even' ? 'Dias pares' : 'Dias ímpares' };
    }
    if (type === 'weekdays') {
      if (weekdays.length === 0) return null;
      const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => weekdays.includes(d));
      const names = order.map((d) => ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d]!);
      return { ...base, kind: 'weekdays', weekdays, anchorStart: startOfDay(now).toISOString(), cycleHours: 24, label: cap(names.join(', ')) };
    }
    if (!cycle || !anchor) return null;
    return { ...base, kind: 'cycle', anchorStart: anchor.toISOString(), cycleHours: cycle.cycleHours, label: cycle.label };
  };

  const phaseCards = useMemo(() => {
    if (!group || phaseAnchors.length === 0 || !cycle || !startTime) return [];
    const horizon = addDays(now, 90);
    return phaseAnchors.map((anchor, i) => {
      const p: SchedulePattern = {
        id: 'phase', userId: currentUserId, groupId: group.id, kind: 'cycle', startTime, anchorStart: anchor.toISOString(),
        dutyHours: cycle.dutyHours, cycleHours: cycle.cycleHours, label: cycle.label, active: true,
      };
      const next = generateShifts(p, group, now, horizon).slice(0, 4);
      // colegas do grupo (mesmo período) que trabalham em ao menos metade desses dias
      const counts = new Map<string, number>();
      for (const sh of next) {
        const day = new Date(sh.startsAt).toDateString();
        const seen = new Set<string>();
        for (const o of state.shifts) {
          if (o.groupId !== group.id || o.assignedUserId === currentUserId || o.period !== sh.period) continue;
          if (o.status !== 'scheduled' && o.status !== 'swapped') continue;
          if (new Date(o.startsAt).toDateString() !== day || seen.has(o.assignedUserId)) continue;
          seen.add(o.assignedUserId);
          counts.set(o.assignedUserId, (counts.get(o.assignedUserId) ?? 0) + 1);
        }
      }
      const need = Math.max(1, Math.ceil(next.length / 2));
      const mates = [...counts.entries()]
        .filter(([, c]) => c >= need)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([id]) => firstName(state.users.find((u) => u.id === id)?.name ?? ''))
        .filter(Boolean);
      return { i, days: next.map((s) => dayLabel(new Date(s.startsAt))), mates };
    });
  }, [group, phaseAnchors, cycle, startTime, now, currentUserId, state]);

  const adjustValid = !needsAdjust || (type === 'weekdays' ? weekdays.length > 0 : phase !== null);
  const finalPattern = patternFor(isCycle && phase !== null ? phaseAnchors[phase] ?? null : null);

  const preview = useMemo(
    () => (current === 'review' && group && finalPattern ? computePreview(state, currentUserId, group, finalPattern, now) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [current, group, state, currentUserId, now, type, startTime, dutyHours, weekdays, phase, cycle?.cycleHours],
  );

  const perMonth = !finalPattern ? 0
    : finalPattern.kind === 'parity' ? 365 / 12 / 2
      : finalPattern.kind === 'weekdays' ? (weekdays.length * 52) / 12
        : (30 * 24) / finalPattern.cycleHours;
  const hoursPerMonth = perMonth * dutyHours;
  const replaces = !!group && state.patterns.some((p) => p.userId === currentUserId && p.groupId === group.id && p.active);

  const canContinue = current === 'group' ? !!group
    : current === 'type' ? !!scale && (type !== 'custom' || (shiftValidCustom(scale)))
      : current === 'shift' ? shiftValid
        : current === 'adjust' ? adjustValid
          : !!finalPattern;

  const go = (i: number) => setStepId(steps[Math.max(0, Math.min(steps.length - 1, i))]!);

  const save = () => {
    if (!group || !finalPattern) return;
    createPattern({
      groupId: group.id, kind: finalPattern.kind, parity: finalPattern.parity, weekdays: finalPattern.weekdays,
      startTime: finalPattern.startTime, anchorStart: finalPattern.anchorStart, dutyHours: finalPattern.dutyHours,
      cycleHours: finalPattern.cycleHours, label: finalPattern.label,
    });
    setActiveGroupId(group.id);
    toast.success(`Escala ${finalPattern.label} salva em ${group.name}`, { description: 'Seus plantões já aparecem no calendário.' });
    router.push('/calendario');
  };

  if (!hydrated) return <Loading />;
  if (groups.length === 0) {
    return (
      <main className="mx-auto w-full max-w-md p-4">
        <PageHeader title="Nova escala" back="/calendario" />
        <EmptyState icon={CalendarPlus} title="Você ainda não está em um grupo" description="Entre em um grupo para cadastrar sua escala."
          action={<Button onClick={() => router.push('/onboarding')}>Entrar em um grupo</Button>} />
      </main>
    );
  }

  const summaryLine = group && finalPattern
    ? `${finalPattern.label} · ${shiftText} · ${group.name} · ≈${num(perMonth)} plantões/mês · ${num(hoursPerMonth)}h`
    : '';
  const wide = current === 'review';

  return (
    <main className={`mx-auto w-full px-4 pb-28 pt-4 ${wide ? 'max-w-4xl' : 'max-w-xl'}`}>
      <PageHeader title="Cadastrar minha escala" back={idx === 0 ? '/calendario' : undefined} className="pb-3" />
      <StepIndicator steps={steps.map((s) => STEP_LABEL[s])} current={idx} />
      <h2 className="mt-5 font-display text-xl font-bold tracking-tight">{TITLE[current]}</h2>

      <div className="mt-4 space-y-4">
        {current === 'group' ? (
          <div role="radiogroup" aria-label="Grupo" className="grid gap-2">
            {groups.map((g) => (
              <OptionCard key={g.id} selected={group?.id === g.id} onSelect={() => { setPickedGroup(g.id); setStartKind(null); setPhase(null); }}>
                <span className="font-semibold">{g.name}</span>
                <span className="num text-xs text-muted-foreground">{g.dayStart} / {g.nightStart}</span>
              </OptionCard>
            ))}
          </div>
        ) : null}

        {current === 'type' ? (
          <>
            <ScalePicker value={scale} onChange={(v) => { setScale(v); setPhase(null); }} />
            <p className="flex items-start gap-2 rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                <strong className="font-semibold text-foreground">Pares/ímpares</strong> seguem o dia do mês: num mês de 31 dias podem emendar dois plantões seguidos (dia 31 e dia 1).{' '}
                <strong className="font-semibold text-foreground">12x36</strong> segue o ciclo contínuo, sempre com 36 h de folga.
              </span>
            </p>
          </>
        ) : null}

        {current === 'shift' && group ? (
          <>
            <StartPicker kind={startKind ?? ('none' as StartKind)} onKind={(k) => { setStartKind(k); setPhase(null); }} other={otherTime}
              onOther={(v) => { setOtherTime(v); setPhase(null); }} dayStart={group.dayStart} nightStart={group.nightStart}
              duration={isCycle ? undefined : otherDuration} onDuration={isCycle ? undefined : setOtherDuration} />
            {isCycle && cycle ? <p className="text-sm text-muted-foreground">Plantão de {cycle.dutyHours} h por ciclo.</p> : null}
            {startKind && !shiftValid ? <p className="text-sm text-critical-fg">Informe valores válidos.</p> : null}
          </>
        ) : null}

        {current === 'adjust' && type === 'weekdays' ? (
          <>
            <p className="text-sm text-muted-foreground">Em quais dias da semana você trabalha?</p>
            <WeekdayPicker value={weekdays} onChange={setWeekdays} />
          </>
        ) : null}

        {current === 'adjust' && isCycle ? (
          <>
            <p className="text-sm text-muted-foreground">Em quais dias você está trabalhando? Escolha a sua turma.</p>
            <div role="radiogroup" aria-label="Turma" className="grid gap-2">
              {phaseCards.map((c) => (
                <OptionCard key={c.i} selected={phase === c.i} onSelect={() => setPhase(c.i)}>
                  <span className="font-display text-lg font-bold">Turma {String.fromCharCode(65 + c.i)}</span>
                  <span className="num text-sm">{c.days.join(' · ')}</span>
                  {c.mates.length > 0 ? <span className="text-xs text-muted-foreground">com {c.mates.join(', ')}</span> : null}
                </OptionCard>
              ))}
            </div>
          </>
        ) : null}

        {current === 'review' && group && finalPattern ? (
          <>
            <div className="rounded-xl border bg-card p-3">
              <p className="num text-sm font-semibold">{summaryLine}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {steps.slice(0, -1).map((s, i) => (
                  <Button key={s} type="button" variant="outline" size="sm" className="h-9" onClick={() => go(i)}>
                    Alterar {STEP_LABEL[s].toLowerCase()} <ChevronRight className="size-3.5" aria-hidden />
                  </Button>
                ))}
              </div>
            </div>
            {preview ? <SchedulePreview preview={preview} now={now} /> : null}
            {replaces ? (
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                Confirmar substitui sua escala atual em {group.name}: os plantões futuros dela são trocados pelos novos.
              </p>
            ) : null}
          </>
        ) : null}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className={`mx-auto flex w-full items-center gap-3 ${wide ? 'max-w-4xl' : 'max-w-xl'}`}>
          {idx > 0 ? (
            <Button variant="outline" size="lg" className="h-11 px-5" onClick={() => go(idx - 1)}>Voltar</Button>
          ) : null}
          {current === 'review' ? (
            <Button size="lg" className="h-11 flex-1 text-base" disabled={!canContinue} onClick={save}>Confirmar escala</Button>
          ) : (
            <Button size="lg" className="h-11 flex-1 text-base" disabled={!canContinue} onClick={() => go(idx + 1)}>Continuar</Button>
          )}
        </div>
      </div>
    </main>
  );
}

function shiftValidCustom(v: ScaleValue) {
  return v.customWork >= 1 && v.customWork <= 48 && v.customRest >= 0 && v.customWork + v.customRest <= 480;
}
