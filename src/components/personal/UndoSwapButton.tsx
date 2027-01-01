'use client';

import { Undo2 } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { useMockStore } from '@/lib/mock/store';
import type { PersonalSwap } from '@/lib/types';
import { useBusy } from '@/lib/ui/useBusy';
import { cn } from '@/lib/utils';

export interface UndoSwapButtonProps extends Omit<ComponentProps<typeof Button>, 'onClick' | 'children'> {
  swap: PersonalSwap;
  /** Só "Desfazer", sem ícone, para caber dentro do cartão. */
  compact?: boolean;
}

/** "Desfazer troca" da escala pessoal (P-09), com confirmação. Direto: não há pedido nem aceite. */
export function UndoSwapButton({ swap, compact = false, disabled, className, ...props }: UndoSwapButtonProps) {
  const { undoPersonalSwap } = useMockStore();
  const { busy, run } = useBusy();
  const [open, setOpen] = useState(false);
  const undo = () =>
    void run(async () => {
      setOpen(false);
      const r = await undoPersonalSwap(swap.id);
      if (r.ok) toast.success('Troca desfeita');
      else toast.error(r.error ?? 'Não foi possível concluir.');
    });
  return (
    <>
      <Button
        data-slot="undo-swap-button"
        variant={compact ? 'ghost' : 'outline'}
        aria-label="Desfazer troca"
        {...props}
        className={cn('h-11', compact && 'text-foreground', className)}
        disabled={busy || disabled}
        onClick={() => setOpen(true)}
      >
        {compact ? (
          'Desfazer'
        ) : (
          <>
            <Undo2 aria-hidden /> Desfazer troca
          </>
        )}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Desfazer troca?"
        description={
          swap.receivedShiftId
            ? 'Seu plantão volta para a agenda e o plantão da troca sai.'
            : 'O plantão volta para a sua agenda.'
        }
        confirmLabel="Desfazer troca"
        busy={busy}
        onConfirm={undo}
      />
    </>
  );
}
