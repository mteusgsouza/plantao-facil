'use client';

import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { OnboardingMode } from './useOnboarding';

export interface OnboardingFooterProps extends ComponentProps<'div'> {
  step: number;
  /** Último passo (0-based). */
  lastStep: number;
  groupReady: boolean;
  /** Criando o grupo ou gravando o nome: desabilita o botão principal. */
  busy?: boolean;
  /** Passo 1 sem nome digitado: não dá para seguir. */
  nameMissing?: boolean;
  mode: OnboardingMode;
  /** Criou o grupo só para gerenciar (G-09): o último passo convida a equipe em vez de pedir a escala. */
  managerOnly?: boolean;
  onInviteTeam?: () => void;
  onGoPanel?: () => void;
  onNext: () => void;
  onBack: () => void;
  onConfirmGroup: () => void;
  onCreateSchedule: () => void;
  onSkip: () => void;
}

const BIG = 'h-12 w-full text-base';

type PrimaryActionProps = Pick<
  OnboardingFooterProps,
  | 'step'
  | 'lastStep'
  | 'groupReady'
  | 'busy'
  | 'nameMissing'
  | 'mode'
  | 'onNext'
  | 'onConfirmGroup'
  | 'onCreateSchedule'
>;

function PrimaryAction({
  step,
  lastStep,
  groupReady,
  busy,
  nameMissing,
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
        {mode === 'join' ? 'Pedir para entrar' : mode === 'personal' ? 'Continuar' : busy ? 'Criando…' : 'Criar grupo'}
      </Button>
    );
  }
  return (
    <Button size="lg" className={BIG} disabled={step === 0 && (nameMissing || busy)} onClick={onNext}>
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
  nameMissing,
  mode,
  managerOnly,
  onInviteTeam,
  onGoPanel,
  onNext,
  onBack,
  onConfirmGroup,
  onCreateSchedule,
  onSkip,
  className,
  ...props
}: OnboardingFooterProps) {
  if (managerOnly && step === lastStep) {
    return (
      <div data-slot="onboarding-footer" {...props} className={cn('space-y-2', className)}>
        <Button size="lg" className={BIG} onClick={onInviteTeam}>
          Convidar a equipe
        </Button>
        <Button variant="ghost" size="lg" className={BIG} onClick={onGoPanel}>
          Ir para o painel
        </Button>
      </div>
    );
  }
  return (
    <div data-slot="onboarding-footer" {...props} className={cn('space-y-2', className)}>
      <PrimaryAction
        step={step}
        lastStep={lastStep}
        groupReady={groupReady}
        busy={busy}
        nameMissing={nameMissing}
        mode={mode}
        onNext={onNext}
        onConfirmGroup={onConfirmGroup}
        onCreateSchedule={onCreateSchedule}
      />
      {step === lastStep && mode !== 'join' ? (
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
