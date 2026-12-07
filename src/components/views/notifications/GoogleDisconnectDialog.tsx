'use client';

import { useState } from 'react';
import { SettingSwitchRow } from '@/components/common/SettingRow';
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
  onConfirm: (deleteCalendar: boolean) => void;
  className?: string;
}

/** Confirma o desligamento e pergunta se a agenda "Plantões" também sai do Google da pessoa. */
export function GoogleDisconnectDialog({
  open,
  onOpenChange,
  busy,
  onConfirm,
  className,
}: GoogleDisconnectDialogProps) {
  const [deleteCalendar, setDeleteCalendar] = useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="google-disconnect-dialog" className={className}>
        <DialogHeader>
          <DialogTitle>Desconectar o Google Agenda?</DialogTitle>
          <DialogDescription>
            Apagamos os eventos do Google que aparecem no app e a autorização que guardamos. Seus compromissos criados
            aqui continuam.
          </DialogDescription>
        </DialogHeader>
        <SettingSwitchRow
          title="Remover também a agenda Plantões do seu Google?"
          description={
            deleteCalendar
              ? 'Os plantões que enviamos saem do seu Google.'
              : 'A agenda Plantões fica no seu Google, parada, até você apagar ou conectar de novo.'
          }
          checked={deleteCalendar}
          onCheckedChange={setDeleteCalendar}
        />
        <DialogFooter>
          <Button variant="outline" className="h-11" disabled={busy} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button variant="destructive" className="h-11" disabled={busy} onClick={() => onConfirm(deleteCalendar)}>
            Desconectar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
