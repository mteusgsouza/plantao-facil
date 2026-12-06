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
import { isRemoteShiftId } from '@/lib/groups/mergeTransfers';
import { useMockStore } from '@/lib/mock/store';
import { absenceTimingError } from '@/lib/schedule/absenceRules';
import type { Absence, AbsenceType } from '@/lib/types';

/** Anexo simulado (só nos grupos de exemplo): guarda só o nome do arquivo. Em grupo real não há anexo (dado de saúde). */
function AttachmentField({ type, file, onFile }: { type: AbsenceType; file: string; onFile: (name: string) => void }) {
  return (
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
          onChange={(e) => onFile(e.target.files?.[0]?.name ?? '')}
        />
      </label>
      {type === 'medical_certificate' && !file ? (
        <p className="text-xs text-muted-foreground">Sem anexo, o gerente pode pedir o documento depois.</p>
      ) : null}
    </div>
  );
}

/**
 * Dialog para marcar (ou corrigir) falta/atestado. A falta só vale depois que o plantão começa; atestado a qualquer
 * momento. Em grupo real só a pessoa e os gerentes veem o tipo e a observação, e não há anexo (V-06).
 */
export function AbsenceDialog({
  shiftId,
  current,
  open,
  onOpenChange,
  className,
}: {
  shiftId: string;
  /** Registro existente (correção): preenche o tipo e a observação. */
  current?: Absence;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  className?: string;
}) {
  const { markAbsence, state, now } = useMockStore();
  const [picked, setPicked] = useState<AbsenceType>(current?.type ?? 'absence');
  const [note, setNote] = useState(current?.note ?? '');
  const [file, setFile] = useState('');
  const remote = isRemoteShiftId(shiftId);
  const startsAt = state.shifts.find((x) => x.id === shiftId)?.startsAt;
  const absenceBlocked = startsAt ? absenceTimingError('absence', startsAt, now) : undefined;
  const type = absenceBlocked && picked === 'absence' ? 'medical_certificate' : picked;

  const reset = () => {
    setPicked(current?.type ?? 'absence');
    setNote(current?.note ?? '');
    setFile('');
  };
  const confirm = async () => {
    const r = await markAbsence({ shiftId, type, note: note.trim() || undefined, attachmentName: file || undefined });
    if (!r.id) return toast.error(r.error ?? 'Não foi possível registrar.');
    const what = type === 'absence' ? 'Falta registrada' : 'Atestado registrado';
    toast.success(`${what}. ${remote ? 'Os gerentes do grupo veem o registro.' : 'Os gerentes foram avisados.'}`);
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
          <DialogTitle>{current ? 'Alterar falta ou atestado' : 'Marcar falta ou atestado'}</DialogTitle>
          <DialogDescription>
            {remote
              ? 'Só você e os gerentes do grupo veem se foi falta ou atestado. Os colegas veem apenas “ausente”.'
              : 'Os gerentes do grupo serão notificados.'}
          </DialogDescription>
        </DialogHeader>
        <RadioGroup value={type} onValueChange={(v) => setPicked(v as AbsenceType)} aria-label="Tipo">
          {(
            [
              ['absence', 'Falta'],
              ['medical_certificate', 'Atestado'],
            ] as const
          ).map(([v, l]) => (
            <Label key={v} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3">
              <RadioGroupItem value={v} disabled={v === 'absence' && !!absenceBlocked} />
              {l}
            </Label>
          ))}
        </RadioGroup>
        {absenceBlocked ? <p className="text-xs text-muted-foreground">{absenceBlocked}</p> : null}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="abs-note">Observação (opcional)</Label>
          <Textarea
            id="abs-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex.: consulta de urgência"
            maxLength={500}
            rows={3}
          />
        </div>
        {remote ? null : <AttachmentField type={type} file={file} onFile={setFile} />}
        <DialogFooter>
          <Button variant="outline" className="h-11 sm:h-8" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button className="h-11 sm:h-8" onClick={() => void confirm()}>
            Confirmar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
