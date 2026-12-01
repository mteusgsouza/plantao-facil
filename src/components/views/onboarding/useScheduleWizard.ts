'use client';

import { useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { groupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { nextShiftOptions } from '@/lib/schedule/nextShift';
import { computePreview } from './computePreview';
import { resolveCycle } from './scale';
import { useWizardSelection, type WizardSelection } from './useWizardSelection';
import { buildOptionExtras, shiftHints } from './wizardCollisions';
import {
  buildPattern,
  buildSteps,
  canContinueFor,
  num,
  perMonthOf,
  resolveGroup,
  resolveShift,
  stepLabel,
  stepTitle,
  type PatternCtx,
  type StepId,
} from './wizardModel';
import { buildReviewRows } from './wizardReview';

/** Derivações do padrão (turno, turmas, avisos de colisão, padrão final e prévia) a partir das escolhas. */
function useWizardPattern(sel: WizardSelection, ctx: PatternCtx, current: StepId) {
  const { state, userId, now, group, cycle, weekdays } = ctx;
  const { scale, startKind, otherTime, otherDuration, nextAnchor } = sel;
  const isCycle = !!cycle;
  const needsAdjust = !!ctx.type && ctx.type !== 'even' && ctx.type !== 'odd';
  const shift = useMemo(
    () => resolveShift({ group, startKind, otherTime, otherDuration, cycle }),
    [group, startKind, otherTime, otherDuration, cycle],
  );
  const { startTime, dutyHours, shiftValid } = shift;

  const nextOptions = useMemo(
    () =>
      cycle && startTime && shiftValid
        ? nextShiftOptions({ cycleHours: cycle.cycleHours, dutyHours: cycle.dutyHours, startTime, now })
        : [],
    [cycle, startTime, shiftValid, now],
  );
  const optionExtras = useMemo(() => {
    if (!group || !cycle || !startTime || nextOptions.length === 0) return [];
    const anchors = nextOptions.map((o) => o.anchorStart);
    return buildOptionExtras({ state, userId, now, group, cycle, startTime, anchors });
  }, [state, userId, now, group, cycle, startTime, nextOptions]);
  const hints = useMemo(() => (current === 'shift' ? shiftHints(ctx) : {}), [ctx, current]);

  const nextShift = nextOptions.find((o) => o.anchorStart.toISOString() === nextAnchor) ?? null;
  const anchor = isCycle ? (nextShift?.anchorStart ?? null) : null;
  const finalPattern = useMemo(
    () => buildPattern(ctx, { anchor, startTime, dutyHours, valid: shiftValid }),
    [ctx, anchor, startTime, dutyHours, shiftValid],
  );
  const preview = useMemo(
    () =>
      current === 'review' && group && finalPattern
        ? computePreview({ state, userId, group, pattern: finalPattern, now })
        : null,
    [current, group, state, userId, now, finalPattern],
  );
  const adjustValid = !needsAdjust || (ctx.type === 'weekdays' ? weekdays.length > 0 : nextShift !== null);
  const canContinue = canContinueFor({ current, group, scale, shiftValid, adjustValid, finalPattern, preview });
  return { ...shift, isCycle, nextOptions, optionExtras, nextShift, hints, finalPattern, preview, canContinue };
}

export function useScheduleWizard() {
  const store = useMockStore();
  const { state, hydrated, now, currentUserId, activeGroupId } = store;
  const router = useRouter();
  const fromOnboarding = useSearchParams().get('from') === 'onboarding';
  const groups = useMemo(() => groupsForUser(state, currentUserId), [state, currentUserId]);
  const sel = useWizardSelection();
  const { scale, weekdays } = sel;

  const needsGroup = groups.length > 1 && !fromOnboarding;
  const group = resolveGroup({ groups, needsGroup, fromOnboarding, pickedGroup: sel.pickedGroup, activeGroupId });
  const type = scale?.type;
  const cycle = useMemo(() => (scale ? resolveCycle(scale) : null), [scale]);
  const ctx = useMemo<PatternCtx>(
    () => ({ state, userId: currentUserId, now, group, type, cycle, weekdays }),
    [state, currentUserId, now, group, type, cycle, weekdays],
  );

  const needsAdjust = !!type && type !== 'even' && type !== 'odd';
  const steps = buildSteps(needsGroup, needsAdjust);
  const current: StepId = steps.includes(sel.stepId) ? sel.stepId : steps[0]!;
  const idx = steps.indexOf(current);
  const go = (i: number) => sel.setStepId(steps[Math.max(0, Math.min(steps.length - 1, i))]!);

  const p = useWizardPattern(sel, ctx, current);
  const { finalPattern, shiftText } = p;
  const perMonth = perMonthOf(finalPattern, weekdays.length);
  const hoursPerMonth = perMonth * p.dutyHours;
  const replaces =
    !!group && state.patterns.some((x) => x.userId === currentUserId && x.groupId === group.id && x.active);
  const summaryLine =
    group && finalPattern
      ? `${finalPattern.label} · ${shiftText} · ${group.name} · ≈${num(perMonth)} plantões/mês · ${num(hoursPerMonth)}h`
      : '';

  const save = () => {
    if (!group || !finalPattern) return;
    store.createPattern({
      groupId: group.id,
      kind: finalPattern.kind,
      parity: finalPattern.parity,
      weekdays: finalPattern.weekdays,
      startTime: finalPattern.startTime,
      anchorStart: finalPattern.anchorStart,
      dutyHours: finalPattern.dutyHours,
      cycleHours: finalPattern.cycleHours,
      label: finalPattern.label,
    });
    store.setActiveGroupId(group.id);
    toast.success(`Escala ${finalPattern.label} salva em ${group.name}`, {
      description: 'Seus plantões já aparecem no calendário.',
    });
    router.push('/calendario');
  };

  return {
    ...sel,
    ...p,
    hydrated,
    now,
    groups,
    group,
    type,
    cycle,
    needsGroup,
    steps: steps.map((s) => stepLabel(s, type)),
    current,
    idx,
    title: stepTitle(current, type),
    wide: current === 'review',
    replaces,
    summaryLine,
    reviewRows: buildReviewRows({
      group,
      needsGroup,
      scale,
      cycle,
      shiftText,
      weekdays,
      nextShift: p.nextShift,
      startTime: p.startTime,
    }),
    next: () => go(idx + 1),
    back: () => go(idx - 1),
    goToStep: sel.setStepId,
    save,
  };
}

export type ScheduleWizard = ReturnType<typeof useScheduleWizard>;
