'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CalendarPlus } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { StepDays } from './StepDays';
import { StepGroup } from './StepGroup';
import { StepIndicator } from './StepIndicator';
import { StepName } from './StepName';
import { UsePersonalSchedule } from './UsePersonalSchedule';
import { StepReview } from './StepReview';
import { StepScale } from './StepScale';
import { StepShift } from './StepShift';
import { useScheduleWizard, type ScheduleWizard } from './useScheduleWizard';
import { WizardFooter } from './WizardFooter';

function WizardLoading() {
  return (
    <main className="mx-auto w-full max-w-xl p-4">
      <div className="h-8 w-48 animate-pulse rounded bg-muted" />
      <div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" />
    </main>
  );
}

function NoGroup() {
  const router = useRouter();
  return (
    <main className="mx-auto w-full max-w-md p-4">
      <PageHeader title="Nova escala" back="/calendario" />
      <EmptyState
        icon={CalendarPlus}
        title="Esse link de escala não está disponível"
        description="Escolha de novo: escala pessoal, entrar num grupo com código ou criar um grupo."
        action={<Button onClick={() => router.push('/escala/adicionar')}>Adicionar escala</Button>}
      />
    </main>
  );
}

function PersonalMissing() {
  const router = useRouter();
  return (
    <main className="mx-auto w-full max-w-md p-4">
      <PageHeader title="Minhas escalas" back="/escala" />
      <EmptyState
        icon={CalendarPlus}
        title="Não achamos essa escala"
        description="Ela pode ter sido excluída. Volte para Minhas escalas."
        action={<Button onClick={() => router.push('/escala')}>Ir para Minhas escalas</Button>}
      />
    </main>
  );
}

function ShiftStep({ w }: { w: ScheduleWizard }) {
  if (!w.group) return null;
  return (
    <StepShift
      group={w.group}
      startKind={w.startKind}
      onKind={w.changeKind}
      otherTime={w.otherTime}
      onOtherTime={w.changeOtherTime}
      otherDuration={w.otherDuration}
      onOtherDuration={w.setOtherDuration}
      cycle={w.cycle}
      hints={w.hints}
      invalid={!w.shiftValid}
    />
  );
}

function StepContent({ w }: { w: ScheduleWizard }) {
  switch (w.current) {
    case 'name':
      return <StepName name={w.personal.name} existing={w.personal.sameName} onChange={w.personal.setName} />;
    case 'group':
      return <StepGroup groups={w.groups} selectedId={w.group?.id} onPick={w.pickGroup} />;
    case 'type':
      return (
        <div className="space-y-4">
          <UsePersonalSchedule sources={w.personalSources.sources} onSelect={w.personalSources.applyPersonal} />
          <StepScale value={w.scale} onChange={w.changeScale} />
        </div>
      );
    case 'shift':
      return <ShiftStep w={w} />;
    case 'adjust':
      return (
        <StepDays
          mode={w.type === 'weekdays' ? 'weekdays' : 'cycle'}
          weekdays={w.weekdays}
          onToggleWeekday={w.toggleWeekday}
          alternate={w.type === '12x36'}
          todayOver={w.todayOver}
          options={w.nextOptions}
          extras={w.optionExtras}
          startTime={w.startTime}
          showTime={w.startKind !== 'day'}
          selected={w.nextAnchor}
          onPick={w.setNextAnchor}
        />
      );
    default:
      return w.group && w.finalPattern ? (
        <StepReview
          summaryLine={w.summaryLine}
          rows={w.reviewRows}
          onEdit={w.goToStep}
          preview={w.preview}
          group={w.group}
          pattern={w.finalPattern}
          now={w.now}
          replacesIn={w.replaces ? w.group.name : undefined}
          direct={w.direct}
          keepsSwaps={w.keepsSwaps}
        />
      ) : null;
  }
}

function Wizard() {
  const w = useScheduleWizard();
  if (!w.hydrated) return <WizardLoading />;
  if (w.personal.active && w.groups.length === 0) return w.personal.missing ? <PersonalMissing /> : <WizardLoading />;
  if (w.groups.length === 0) return <NoGroup />;
  return (
    <main
      data-slot="schedule-wizard"
      data-step={w.current}
      className={cn('mx-auto w-full px-4 pt-4 pb-28', w.wide ? 'max-w-4xl' : 'max-w-xl')}
    >
      <PageHeader title={w.pageTitle} back={w.idx === 0 ? true : undefined} className="pb-3" />
      <StepIndicator steps={w.steps} current={w.idx} />
      <h2 className="mt-5 font-display text-xl font-bold tracking-tight">{w.title}</h2>
      <div className="mt-4">
        <StepContent w={w} />
      </div>
      <WizardFooter
        showBack={w.idx > 0}
        isReview={w.current === 'review'}
        wide={w.wide}
        canContinue={w.canContinue && !w.saving}
        onBack={w.back}
        onNext={w.next}
        onConfirm={w.save}
        confirmLabel={w.confirmLabel}
      />
    </main>
  );
}

/**
 * Cada visita (link ou botão) abre o assistente limpo: o Next guarda a tela escondida com o estado dela, e as escolhas de
 * uma escala apareceriam ao abrir outra. Voltar e avançar do navegador mantêm o rascunho (`bfcacheId` não muda).
 */
function WizardPerVisit() {
  const { bfcacheId } = useRouter();
  const params = useSearchParams();
  return <Wizard key={`${bfcacheId}?${params.toString()}`} />;
}

/** Assistente de escala (`/escala/nova`). */
export function ScheduleWizardView() {
  return (
    <Suspense fallback={<WizardLoading />}>
      <WizardPerVisit />
    </Suspense>
  );
}
