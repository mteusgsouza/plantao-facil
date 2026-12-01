'use client';

import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { shiftsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { Shift } from '@/lib/types';
import { cn } from '@/lib/utils';
import { eventRange, shiftWhen } from './agenda-utils';

function ClashWarning({ clash, className, ...props }: { clash: Shift[] } & React.ComponentProps<'div'>) {
  if (!clash.length) return null;
  return (
    <div
      data-slot="clash-warning"
      {...props}
      className={cn('flex gap-2 rounded-lg border border-warn-border bg-warn-soft p-3 text-sm text-warn-fg', className)}
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="space-y-1">
        <p className="font-medium">Você tem plantão nesse horário. Quer pedir troca?</p>
        {clash.map((s) => (
          <Link key={s.id} href={`/trocas/nova?shift=${s.id}`} className="block num underline underline-offset-2">
            Pedir troca de {shiftWhen(s)}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Campo de formulário: rótulo + input (altura de toque 44px). */
function Field({ id, label, className, ...props }: { label: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...props} className={cn('h-11', className)} />
    </div>
  );
}

export interface NewEventDialogProps {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  defaultDate: string;
  className?: string;
}

export function NewEventDialog({ open, onOpenChange, defaultDate, className }: NewEventDialogProps) {
  const { state, currentUserId, addPersonalEvent } = useMockStore();
  const [title, setTitle] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [date, setDate] = useState(defaultDate);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');

  const range = eventRange({ date, allDay, start, end });
  const clash = range
    ? shiftsForUser(state, currentUserId, { from: range.a, to: range.b }).filter(
        (s) => s.status === 'scheduled' || s.status === 'swapped',
      )
    : [];
  const valid = !!range && title.trim().length > 0;

  const save = () => {
    if (!range || !valid) return;
    addPersonalEvent({ title: title.trim(), startsAt: range.a.toISOString(), endsAt: range.b.toISOString(), allDay });
    toast.success('Compromisso salvo');
    setTitle('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="new-event-dialog" className={className}>
        <DialogHeader>
          <DialogTitle>Novo compromisso</DialogTitle>
          <DialogDescription>Só você vê os detalhes. O gerente vê apenas &ldquo;indisponível&rdquo;.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Field
            id="ev-title"
            label="Título"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Consulta médica"
          />
          <Field
            id="ev-date"
            label="Data"
            type="date"
            className="num"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
            Dia inteiro
            <Switch checked={allDay} onCheckedChange={setAllDay} />
          </label>
          {!allDay ? (
            <div className="grid grid-cols-2 gap-3">
              <Field
                id="ev-start"
                label="Início"
                type="time"
                className="num"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
              <Field
                id="ev-end"
                label="Fim"
                type="time"
                className="num"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </div>
          ) : null}
          <ClashWarning clash={clash} />
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button className="h-11" disabled={!valid} onClick={save}>
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
