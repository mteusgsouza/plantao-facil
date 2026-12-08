'use client';

import { useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { isOnDutyIn, roleIn, teamGroupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { nextShiftOptions } from '@/lib/schedule/nextShift';
import { useInvitedGroup } from './useInvitedGroup';
import { usePersonalSources } from './usePersonalSources';
import { usePersonalWizard, type PersonalWizard } from './usePersonalWizard';
import { computePreview } from './computePreview';
import { wizardMode } from './wizardMode';
import { useSavePattern } from './useSavePattern';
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
function useWizardPattern(sel: WizardSelection, ctx: PatternCtx, current: StepId, nameOk: boolean) {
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
  const canContinue = canContinueFor({ current, nameOk, group, scale, shiftValid, adjustValid, finalPattern, preview });
  return { ...shift, isCycle, nextOptions, optionExtras, nextShift, hints, finalPattern, preview, canContinue };
}

interface WizardGroupsInput {
  join: boolean;
  forcedGroupId: string | null;
  inviteCode: string | null;
  personal: PersonalWizard;
}

/** Grupos que o assistente oferece: o do convite, os de equipe em que a pessoa faz plantão ou, no modo pessoal, só a escala pessoal. */
function useWizardGroups({ join, forcedGroupId, inviteCode, personal }: WizardGroupsInput) {
  const { state, currentUserId } = useMockStore();
  const known = join ? state.groups.find((g) => g.id === forcedGroupId) : undefined;
  // Grupo real ainda fora do estado (a pessoa só entra com a aprovação): vem do convite, pelo código.
  const remoteInvited = useInvitedGroup(inviteCode, join && !known);
  return useMemo(() => {
    if (personal.active) return personal.group ? [personal.group] : [];
    // Quem só gerencia um grupo fica fora do seletor, a menos que o link já aponte para ele ("Também faço plantão").
    const mine = teamGroupsForUser(state, currentUserId).filter(
      (g) => g.id === forcedGroupId || isOnDutyIn(state, g.id, currentUserId),
    );
    // Entrando por convite, o grupo ainda não é "meu" (só vira com a aprovação): vem de todos os grupos.
    const invited = known ?? remoteInvited;
    return invited && !mine.some((g) => g.id === invited.id) ? [...mine, invited] : mine;
  }, [state, currentUserId, known, remoteInvited, forcedGroupId, personal.active, personal.group]);
}

export function useScheduleWizard() {
  const store = useMockStore();
  const { state, hydrated, now, currentUserId, activeGroupId } = store;
  const params = useSearchParams();
  const fromOnboarding = params.get('from') === 'onboarding';
  // Entrar por convite vale com ou sem onboarding ("Adicionar escala" usa o mesmo link).
  const join = params.get('join') === '1';
  const personal = usePersonalWizard(params.get('personal'));
  const forcedGroupId = personal.group?.id ?? params.get('group');
  const inviteCode = params.get('code');
  const groups = useWizardGroups({ join, forcedGroupId, inviteCode, personal });
  const sel = useWizardSelection();
  const { scale, weekdays } = sel;

  const needsGroup =
    !personal.active && groups.length > 1 && !fromOnboarding && !groups.some((g) => g.id === forcedGroupId);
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
  const steps = buildSteps(needsGroup, needsAdjust, personal.isNew);
  const current: StepId = steps.includes(sel.stepId) ? sel.stepId : steps[0]!;
  const idx = steps.indexOf(current);
  const go = (i: number) => sel.setStepId(steps[Math.max(0, Math.min(steps.length - 1, i))]!);

  const p = useWizardPattern(sel, ctx, current, personal.nameOk);
  const { finalPattern, shiftText } = p;
  const perMonth = perMonthOf(finalPattern, weekdays.length);
  const hoursPerMonth = perMonth * p.dutyHours;
  const replaces =
    !!group && state.patterns.some((x) => x.userId === currentUserId && x.groupId === group.id && x.active);
  const mode = wizardMode({
    join,
    isManager: !!group && roleIn(state, group.id, currentUserId) === 'manager',
    hasCurrent: replaces,
    personal: personal.active,
  });
  const summaryLine =
    group && finalPattern
      ? `${finalPattern.label} · ${shiftText} · ${group.name} · ≈${num(perMonth)} plantões/mês · ${num(hoursPerMonth)}h`
      : '';

  const { saving, save } = useSavePattern({ group, finalPattern, join, inviteCode, fromOnboarding, personal });
  const personalSources = usePersonalSources(sel, group, personal.active);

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
    personal,
    personalSources,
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
      needsName: personal.isNew,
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
