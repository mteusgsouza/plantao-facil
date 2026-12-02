'use client';

import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface OnboardingFooterProps extends ComponentProps<'div'> {
  step: number;
  /** Último passo (0-based). */
  lastStep: number;
  groupReady: boolean;
  /** Criando o grupo: desabilita o botão do passo do grupo. */
  busy?: boolean;
  mode: 'join' | 'create';
  onNext: () => void;
  onBack: () => void;
  onConfirmGroup: () => void;
  onCreateSchedule: () => void;
  onSkip: () => void;
}

const BIG = 'h-12 w-full text-base';

type PrimaryActionProps = Pick<
  OnboardingFooterProps,
  'step' | 'lastStep' | 'groupReady' | 'busy' | 'mode' | 'onNext' | 'onConfirmGroup' | 'onCreateSchedule'
>;

function PrimaryAction({
  step,
  lastStep,
  groupReady,
  busy,
  mode,
  onNext,
  onConfirmGroup,
  onCreateSchedule,
}: PrimaryActionProps) {
  if (step === lastStep) {
    return (
      <Button size="lg" className={BIG} onClick={onCreateSchedule}>
        {mode === 'join' ? 'Informar minha escala' : 'Cadastrar minha escala'}
      </Button>
    );
  }
  if (step === 1) {
    return (
      <Button size="lg" className={BIG} disabled={!groupReady || busy} onClick={onConfirmGroup}>
        {mode === 'join' ? 'Pedir para entrar' : busy ? 'Criando…' : 'Criar grupo'}
      </Button>
    );
  }
  return (
    <Button size="lg" className={BIG} onClick={onNext}>
      {step === 0 ? 'Confirmar e continuar' : 'Continuar'}
    </Button>
  );
}

/** Ações do rodapé do onboarding, conforme o passo atual. */
export function OnboardingFooter({
  step,
  lastStep,
  groupReady,
  busy,
  mode,
  onNext,
  onBack,
  onConfirmGroup,
  onCreateSchedule,
  onSkip,
  className,
  ...props
}: OnboardingFooterProps) {
  return (
    <div data-slot="onboarding-footer" {...props} className={cn('space-y-2', className)}>
      <PrimaryAction
        step={step}
        lastStep={lastStep}
        groupReady={groupReady}
        busy={busy}
        mode={mode}
        onNext={onNext}
        onConfirmGroup={onConfirmGroup}
        onCreateSchedule={onCreateSchedule}
      />
      {step === lastStep && mode === 'create' ? (
        <Button variant="ghost" size="lg" className={BIG} onClick={onSkip}>
          Pular
        </Button>
      ) : null}
      {step > 0 && step < lastStep ? (
        <Button variant="ghost" className="h-11 w-full" onClick={onBack}>
          Voltar
        </Button>
      ) : null}
    </div>
  );
}
