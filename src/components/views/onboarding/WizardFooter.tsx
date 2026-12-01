'use client';

import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface WizardFooterProps extends ComponentProps<'div'> {
  showBack: boolean;
  isReview: boolean;
  /** Passo largo (revisão): alinha a barra com o conteúdo `max-w-4xl`. */
  wide: boolean;
  canContinue: boolean;
  onBack: () => void;
  onNext: () => void;
  onConfirm: () => void;
  /** Texto do botão na revisão (padrão: "Salvar escala"). */
  confirmLabel?: string;
}

/** Barra fixa inferior do assistente: Voltar + Continuar / Confirmar escala. */
export function WizardFooter({
  showBack,
  isReview,
  wide,
  canContinue,
  onBack,
  onNext,
  onConfirm,
  confirmLabel = 'Salvar escala',
  className,
  ...props
}: WizardFooterProps) {
  return (
    <div
      data-slot="wizard-footer"
      {...props}
      className={cn(
        'fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80',
        className,
      )}
    >
      <div
        data-slot="wizard-footer-inner"
        data-wide={wide ? '' : undefined}
        className={cn('mx-auto flex w-full items-center gap-3', wide ? 'max-w-4xl' : 'max-w-xl')}
      >
        {showBack ? (
          <Button variant="outline" size="lg" className="h-11 px-5" onClick={onBack}>
            Voltar
          </Button>
        ) : null}
        <Button
          size="lg"
          className="h-11 flex-1 text-base"
          disabled={!canContinue}
          onClick={isReview ? onConfirm : onNext}
        >
          {isReview ? confirmLabel : 'Continuar'}
        </Button>
      </div>
    </div>
  );
}
