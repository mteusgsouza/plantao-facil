'use client';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface GoogleDisconnectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  busy: boolean;
  onConfirm: () => void;
  className?: string;
}

/** Confirma o desligamento. Nada é apagado nem escrito no Google: só revogamos o acesso e limpamos o que importamos. */
export function GoogleDisconnectDialog({
  open,
  onOpenChange,
  busy,
  onConfirm,
  className,
}: GoogleDisconnectDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="google-disconnect-dialog" className={className}>
        <DialogHeader>
          <DialogTitle>Desconectar o Google Agenda?</DialogTitle>
          <DialogDescription>
            Apagamos do app os eventos que vieram do Google e a autorização que guardamos, e revogamos o acesso no
            Google. Seus compromissos criados aqui continuam e nada muda na sua agenda do Google.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" className="h-11" disabled={busy} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button variant="destructive" className="h-11" disabled={busy} onClick={onConfirm}>
            Desconectar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
