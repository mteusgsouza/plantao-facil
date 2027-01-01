'use client';

import { Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { OnboardingFooter } from './OnboardingFooter';
import { StepGroupSetup } from './StepGroupSetup';
import { StepIndicator } from './StepIndicator';
import { StepPermissions } from './StepPermissions';
import { StepProfile } from './StepProfile';
import { StepReady } from './StepReady';
import { ONBOARDING_STEPS, useOnboarding, type Onboarding } from './useOnboarding';

function OnboardingLoading() {
  return (
    <main className="mx-auto w-full max-w-md p-6">
      <div className="h-6 w-full animate-pulse rounded bg-muted" />
      <div className="mt-8 h-64 animate-pulse rounded-xl bg-muted" />
    </main>
  );
}

function StepContent({ o }: { o: Onboarding }) {
  switch (o.step) {
    case 0:
      return (
        <StepProfile
          me={o.me}
          profile={o.profile}
          name={o.shownName}
          onNameChange={o.setName}
          invitedTo={o.invited ? o.invite?.groupName : undefined}
          nameSource={o.nameSource}
        />
      );
    case 1:
      return (
        <StepGroupSetup
          form={o.form}
          onChange={o.patchForm}
          invite={o.invite}
          status={o.inviteStatus}
          error={o.inviteError}
        />
      );
    case 2:
      return <StepPermissions notif={o.notif} onNotif={o.setNotif} showGcal={!o.managerOnly} />;
    default:
      return (
        <StepReady
          name={o.shownName}
          join={o.form.mode === 'join'}
          personal={o.form.mode === 'personal'}
          managerOnly={o.managerOnly}
        />
      );
  }
}

/** Para onde "Cadastrar minha escala" leva, conforme o jeito escolhido no passo do grupo. */
function scheduleHref(o: Onboarding): string {
  if (o.form.mode === 'personal') return '/escala/nova?from=onboarding&personal=new';
  if (o.form.mode === 'join')
    return `/escala/nova?from=onboarding&join=1&group=${o.invite?.groupId ?? ''}&code=${encodeURIComponent(o.invite?.code ?? '')}`;
  return `/escala/nova?from=onboarding&group=${o.createdGroupId ?? ''}`;
}

function OnboardingContent() {
  const o = useOnboarding();
  const router = useRouter();
  if (!o.hydrated) return <OnboardingLoading />;
  return (
    <main
      data-slot="onboarding"
      data-step={o.step}
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-6 pb-8"
    >
      <StepIndicator steps={ONBOARDING_STEPS} current={o.step} />
      <div className="flex-1 py-8">
        <StepContent o={o} />
      </div>
      <OnboardingFooter
        step={o.step}
        lastStep={ONBOARDING_STEPS.length - 1}
        groupReady={o.groupReady}
        busy={o.creating || o.savingName}
        nameMissing={!o.shownName.trim()}
        mode={o.form.mode}
        managerOnly={o.managerOnly}
        onInviteTeam={() => {
          o.finish();
          router.push('/gerente/membros');
        }}
        onGoPanel={() => {
          o.finish();
          router.push('/gerente');
        }}
        onNext={o.next}
        onBack={o.back}
        onConfirmGroup={o.confirmGroup}
        onCreateSchedule={() => {
          o.finish();
          router.push(scheduleHref(o));
        }}
        onSkip={() => {
          o.finish();
          router.push('/calendario');
        }}
      />
    </main>
  );
}

/** Onboarding em 4 passos (`/onboarding`): perfil, grupo, permissões e convite para cadastrar a escala. */
export function OnboardingView() {
  return (
    <Suspense fallback={<OnboardingLoading />}>
      <OnboardingContent />
    </Suspense>
  );
}
