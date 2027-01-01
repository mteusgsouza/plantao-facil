'use client';

import { useState } from 'react';
import { toast } from 'sonner';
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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useMockStore } from '@/lib/mock/store';
import { isPersonalShift } from '@/lib/personal/contacts';
import { absenceTimingError } from '@/lib/schedule/absenceRules';
import type { Absence, AbsenceType } from '@/lib/types';
import { useBusy } from '@/lib/ui/useBusy';

interface FormProps {
  shiftId: string;
  /** Registro existente (correção): preenche o tipo e a observação. */
  current?: Absence;
  onClose: () => void;
}

const OPTIONS: { type: AbsenceType; label: string }[] = [
  { type: 'absence', label: 'Falta' },
  { type: 'medical_certificate', label: 'Atestado' },
];

/** Nasce a cada abertura do diálogo, já com o registro atual. */
function AbsenceForm({ shiftId, current, onClose }: FormProps) {
  const { markAbsence, state, now } = useMockStore();
  const { busy, run } = useBusy();
  const [picked, setPicked] = useState<AbsenceType>(current?.type ?? 'absence');
  const [note, setNote] = useState(current?.note ?? '');
  const shift = state.shifts.find((x) => x.id === shiftId);
  const personal = !!shift && isPersonalShift(state, shift);
  const blocked = shift ? absenceTimingError('absence', shift.startsAt, now) : undefined;
  const type = blocked && picked === 'absence' ? 'medical_certificate' : picked;
  const noun = type === 'absence' ? 'falta' : 'atestado';

  const confirm = () =>
    void run(async () => {
      const r = await markAbsence({ shiftId, type, note: note.trim() || undefined });
      if (!r.id) return void toast.error(r.error ?? 'Não foi possível registrar.');
      const what = type === 'absence' ? 'Falta registrada' : 'Atestado registrado';
      toast.success(personal ? what : `${what}. Os gerentes do grupo veem o registro.`);
      onClose();
    });

  return (
    <>
      <DialogHeader>
        <DialogTitle>{current ? 'Alterar falta ou atestado' : 'Marcar falta ou atestado'}</DialogTitle>
        <DialogDescription>
          {personal
            ? 'Só você vê este registro.'
            : 'Só você e os gerentes do grupo veem se foi falta ou atestado. Os colegas veem apenas “ausente”.'}
        </DialogDescription>
      </DialogHeader>
      <div role="radiogroup" aria-label="Tipo" className="flex flex-col gap-2">
        {OPTIONS.map((o) => {
          const reason = o.type === 'absence' ? blocked : undefined;
          return (
            <SelectableRow
              key={o.type}
              mode="radio"
              checked={type === o.type}
              disabled={!!reason}
              onCheckedChange={() => setPicked(o.type)}
              title={o.label}
              subtitle={reason}
              // Travada: apagada, mas com o motivo legível (a opacidade padrão esconderia o texto).
              className="data-disabled:border-dashed data-disabled:bg-transparent data-disabled:opacity-100"
              classNames={reason ? { title: 'text-muted-foreground', indicator: 'opacity-30' } : undefined}
            />
          );
        })}
      </div>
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
      <DialogFooter>
        <Button variant="outline" className="h-11" disabled={busy} onClick={onClose}>
          Cancelar
        </Button>
        <Button className="h-11" disabled={busy} onClick={confirm}>
          {current ? 'Salvar' : `Marcar ${noun}`}
        </Button>
      </DialogFooter>
    </>
  );
}

export interface AbsenceDialogProps extends Omit<React.ComponentProps<typeof DialogContent>, 'children'> {
  shiftId: string;
  current?: Absence;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}

/**
 * Dialog para marcar (ou corrigir) falta/atestado. A falta só vale depois que o plantão começa (antes disso a opção
 * aparece travada, com o motivo); atestado a qualquer momento. Só a pessoa e os gerentes veem o tipo e a observação,
 * e na escala pessoal, só a pessoa. Não há anexo (V-06, V-08).
 */
export function AbsenceDialog({ shiftId, current, open, onOpenChange, ...props }: AbsenceDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="absence-dialog" {...props}>
        <AbsenceForm shiftId={shiftId} current={current} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
