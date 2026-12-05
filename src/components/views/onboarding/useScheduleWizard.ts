'use client';

import { useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { managersOfGroup } from '@/lib/mock/requestSelectors';
import { groupsForUser, isOnDutyIn, roleIn } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { PatternDraft } from '@/lib/types';
import { nextShiftOptions } from '@/lib/schedule/nextShift';
import { useBusy } from '@/lib/ui/useBusy';
import { useInvitedGroup } from './useInvitedGroup';
import { computePreview } from './computePreview';
import { savedToast, wizardMode } from './wizardMode';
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

/** Derivações do padrão (turno, avisos de colisão, padrão final e prévia) a partir das escolhas. */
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

/** Só os campos de `PatternDraft` (é o que o pedido de entrada guarda no banco). */
const patternDraftOf = (p: PatternDraft): PatternDraft => ({
  kind: p.kind,
  parity: p.parity,
  weekdays: p.weekdays,
  startTime: p.startTime,
  anchorStart: p.anchorStart,
  dutyHours: p.dutyHours,
  cycleHours: p.cycleHours,
  label: p.label,
});

export function useScheduleWizard() {
  const store = useMockStore();
  const { state, hydrated, now, currentUserId, activeGroupId } = store;
  const router = useRouter();
  const params = useSearchParams();
  const fromOnboarding = params.get('from') === 'onboarding';
  const join = fromOnboarding && params.get('join') === '1';
  const forcedGroupId = params.get('group');
  const inviteCode = params.get('code');
  const known = join ? state.groups.find((g) => g.id === forcedGroupId) : undefined;
  // Grupo real ainda fora do estado (a pessoa só entra com a aprovação): vem do convite, pelo código.
  const remoteInvited = useInvitedGroup(inviteCode, join && !known);
  const groups = useMemo(() => {
    // Quem só gerencia um grupo fica fora do seletor, a menos que o link já aponte para ele ("Também faço plantão").
    const mine = groupsForUser(state, currentUserId).filter(
      (g) => g.id === forcedGroupId || isOnDutyIn(state, g.id, currentUserId),
    );
    // Entrando por convite, o grupo ainda não é "meu" (só vira com a aprovação): vem de todos os grupos.
    const invited = known ?? remoteInvited;
    return invited && !mine.some((g) => g.id === invited.id) ? [...mine, invited] : mine;
  }, [state, currentUserId, known, remoteInvited, forcedGroupId]);
  const { busy: saving, run } = useBusy();
  const sel = useWizardSelection();
  const { scale, weekdays } = sel;

  const needsGroup = groups.length > 1 && !fromOnboarding && !groups.some((g) => g.id === forcedGroupId);
  const group = resolveGroup({
    groups,
    needsGroup,
    fromOnboarding,
    pickedGroup: sel.pickedGroup,
    activeGroupId,
    forcedGroupId,
  });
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
  const mode = wizardMode({
    join,
    isManager: !!group && roleIn(state, group.id, currentUserId) === 'manager',
    hasCurrent: replaces,
  });
  const summaryLine =
    group && finalPattern
      ? `${finalPattern.label} · ${shiftText} · ${group.name} · ≈${num(perMonth)} plantões/mês · ${num(hoursPerMonth)}h`
      : '';

  const save = () => {
    if (!group || !finalPattern) return;
    void run(async () => {
      const { id, applied, error } = await store.requestPattern({
        groupId: group.id,
        kind: join ? 'join' : 'change',
        inviteCode: join && group.remote ? (inviteCode ?? undefined) : undefined,
        pattern: patternDraftOf(finalPattern),
      });
      if (error) return void toast.error(error);
      if (!id) return;
      store.setActiveGroupId(group.id);
      const { title, description } = savedToast({
        direct: applied,
        join,
        label: finalPattern.label,
        groupName: group.name,
        managerName: managersOfGroup(state, group.id)[0]?.name,
      });
      toast.success(title, { description });
      router.push(join ? '/calendario' : '/escala');
    });
  };

  return {
    ...sel,
    ...p,
    hydrated,
    saving,
    now,
    groups,
    group,
    type,
    cycle,
    needsGroup,
    steps: steps.map((s) => stepLabel(s, type)),
    current,
    idx,
    wide: current === 'review',
    replaces,
    title: stepTitle(current, type),
    pageTitle: mode.title,
    confirmLabel: mode.confirmLabel,
    direct: mode.direct,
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
