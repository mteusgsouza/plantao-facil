'use client';

import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export interface ConfirmDialogProps extends Omit<ComponentProps<typeof DialogContent>, 'title' | 'children'> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** A consequência concreta (L-04): o que acontece, com o quê e quando. */
  description: ReactNode;
  /** O botão repete o essencial ("Encerrar escala pessoal"). */
  confirmLabel: string;
  cancelLabel?: string;
  /** Ação que apaga ou encerra: botão vermelho. */
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  classNames?: Partial<Record<'root' | 'footer' | 'confirm' | 'cancel', string>>;
}

/** Confirmação simples com a consequência escrita e dois botões de 44px. Estado em `data-slot="confirm-dialog"`. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancelar',
  destructive = false,
  busy = false,
  onConfirm,
  className,
  classNames,
  ...props
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-slot="confirm-dialog"
        data-destructive={destructive ? '' : undefined}
        {...props}
        className={cn(classNames?.root, className)}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter className={classNames?.footer}>
          <Button
            variant="outline"
            className={cn('h-11', classNames?.cancel)}
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            className={cn('h-11', classNames?.confirm)}
            disabled={busy}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
