'use client';

import { useState, type ComponentProps } from 'react';
import { SelectableRow } from '@/components/common/SelectableRow';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type Mode = 'end' | 'delete';

export interface RemoveScheduleDialogProps extends Omit<ComponentProps<typeof DialogContent>, 'title' | 'children'> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  /** Sem regra ativa não há próximos plantões para tirar: só resta apagar. */
  canEnd: boolean;
  busy?: boolean;
  onEnd: () => void;
  onDelete: () => void;
}

const OPTIONS: { mode: Mode; title: string; subtitle: string }[] = [
  {
    mode: 'end',
    title: 'Não trabalho mais aqui',
    subtitle: 'Tira só os próximos plantões. Os que já passaram continuam no seu calendário.',
  },
  {
    mode: 'delete',
    title: 'Cadastrei errado, quero apagar tudo',
    subtitle: 'Apaga a escala inteira, até os plantões que já passaram, com folgas e trocas. Não dá para desfazer.',
  },
];

/** "Remover escala" (P-09): pergunta o motivo e diz o que acontece com os plantões que já passaram (L-04). */
export function RemoveScheduleDialog({
  open,
  onOpenChange,
  name,
  canEnd,
  busy,
  onEnd,
  onDelete,
  ...props
}: RemoveScheduleDialogProps) {
  const [picked, setPicked] = useState<Mode>('end');
  const mode = canEnd ? picked : 'delete';
  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) setPicked('end');
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent data-slot="remove-schedule-dialog" {...props}>
        <DialogHeader>
          <DialogTitle>Remover {name}?</DialogTitle>
          <DialogDescription>
            {canEnd ? 'Escolha o que fazer com os plantões desta escala.' : OPTIONS[1].subtitle}
          </DialogDescription>
        </DialogHeader>
        {canEnd ? (
          <div role="radiogroup" aria-label="O que remover" className="flex flex-col gap-2">
            {OPTIONS.map((o) => (
              <SelectableRow
                key={o.mode}
                mode="radio"
                checked={mode === o.mode}
                onCheckedChange={() => setPicked(o.mode)}
                title={o.title}
                subtitle={o.subtitle}
                classNames={{ title: 'text-clip' }}
              />
            ))}
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="outline" className="h-11" disabled={busy} onClick={() => close(false)}>
            Cancelar
          </Button>
          <Button
            variant={mode === 'delete' ? 'destructive' : 'default'}
            className="h-11"
            disabled={busy}
            onClick={() => {
              close(false);
              if (mode === 'delete') onDelete();
              else onEnd();
            }}
          >
            {mode === 'delete' ? 'Apagar tudo' : 'Tirar próximos plantões'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
