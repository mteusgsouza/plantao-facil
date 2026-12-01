'use client';

import { Paperclip } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { useMockStore } from '@/lib/mock/store';
import type { AbsenceType } from '@/lib/types';

/** Dialog para marcar falta/atestado (anexo simulado: guarda só o nome do arquivo). */
export function AbsenceDialog({
  shiftId,
  open,
  onOpenChange,
  className,
}: {
  shiftId: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  className?: string;
}) {
  const { markAbsence } = useMockStore();
  const [type, setType] = useState<AbsenceType>('absence');
  const [note, setNote] = useState('');
  const [file, setFile] = useState('');

  const reset = () => {
    setType('absence');
    setNote('');
    setFile('');
  };
  const confirm = () => {
    markAbsence({ shiftId, type, note: note.trim() || undefined, attachmentName: file || undefined });
    toast.success(
      type === 'absence'
        ? 'Falta registrada. Os gerentes foram avisados.'
        : 'Atestado registrado. Os gerentes foram avisados.',
    );
    onOpenChange(false);
    reset();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) reset();
      }}
    >
      <DialogContent data-slot="absence-dialog" className={className}>
        <DialogHeader>
          <DialogTitle>Marcar falta ou atestado</DialogTitle>
          <DialogDescription>Os gerentes do grupo serão notificados.</DialogDescription>
        </DialogHeader>
        <RadioGroup value={type} onValueChange={(v) => setType(v as AbsenceType)} aria-label="Tipo">
          {(
            [
              ['absence', 'Falta'],
              ['medical_certificate', 'Atestado'],
            ] as const
          ).map(([v, l]) => (
            <Label key={v} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3">
              <RadioGroupItem value={v} />
              {l}
            </Label>
          ))}
        </RadioGroup>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="abs-note">Observação (opcional)</Label>
          <Textarea
            id="abs-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex.: consulta de urgência"
            rows={3}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="abs-file">
            Anexo{type === 'medical_certificate' ? ' (recomendado para atestado)' : ' (opcional)'}
          </Label>
          <label
            htmlFor="abs-file"
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 text-sm text-muted-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
          >
            <Paperclip className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 truncate">{file || 'Escolher arquivo'}</span>
            <input
              id="abs-file"
              type="file"
              className="sr-only"
              onChange={(e) => setFile(e.target.files?.[0]?.name ?? '')}
            />
          </label>
          {type === 'medical_certificate' && !file ? (
            <p className="text-xs text-muted-foreground">Sem anexo, o gerente pode pedir o documento depois.</p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-11 sm:h-8" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button className="h-11 sm:h-8" onClick={confirm}>
            Confirmar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
