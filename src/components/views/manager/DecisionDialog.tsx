'use client';

import { useState, type ComponentProps, type ReactNode } from 'react';
import { FormField } from '@/components/common/FormField';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

export interface DecisionDialogProps extends Omit<ComponentProps<typeof DialogContent>, 'title' | 'children'> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  /** Recusar: botão destrutivo. */
  destructive?: boolean;
  /** Recebe a nota (já sem espaços) ou undefined. */
  onConfirm: (note: string | undefined) => void;
  /** Conteúdo extra acima da nota (avisos de impacto etc.). */
  children?: ReactNode;
}

/** Confirmação de uma decisão do gerente, com nota opcional para quem pediu. */
export function DecisionDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive = false,
  onConfirm,
  children,
  ...props
}: DecisionDialogProps) {
  const [note, setNote] = useState('');
  const close = (o: boolean) => {
    onOpenChange(o);
    if (!o) setNote('');
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent data-slot="decision-dialog" {...props}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        {children}
        <FormField label="Nota para quem pediu (opcional)">
          {(control) => (
            <Textarea
              {...control}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex.: aprovado, obrigado por avisar"
            />
          )}
        </FormField>
        <DialogFooter>
          <Button variant="outline" className="h-11 sm:h-8" onClick={() => close(false)}>
            Cancelar
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            className="h-11 sm:h-8"
            onClick={() => {
              onConfirm(note.trim() || undefined);
              close(false);
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
