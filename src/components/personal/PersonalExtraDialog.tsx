'use client';

import { format } from 'date-fns';
import { CalendarPlus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { FormField } from '@/components/common/FormField';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { personalGroupsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { endOf, hhmmLabel } from '@/lib/schedule/startPresets';
import type { Period } from '@/lib/types';
import { groupColorVars } from '@/lib/ui/colors';
import { useBusy } from '@/lib/ui/useBusy';

export interface PersonalExtraDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Dia sugerido (`yyyy-MM-dd`). */
  date?: string;
  className?: string;
}

const HOURS = [6, 8, 12, 24];

function ExtraForm({ date: initialDate, onDone }: { date?: string; onDone: () => void }) {
  const { state, now, currentUserId, addPersonalExtra } = useMockStore();
  const { busy, run } = useBusy();
  const schedules = personalGroupsForUser(state, currentUserId);
  const [groupId, setGroupId] = useState(schedules[0]?.id ?? '');
  const group = schedules.find((g) => g.id === groupId);
  const [date, setDate] = useState(initialDate ?? format(now, 'yyyy-MM-dd'));
  const [period, setPeriod] = useState<Period>('day');
  const [start, setStart] = useState(group?.dayStart ?? '07:00');
  const [hours, setHours] = useState(12);
  const ready = !!group && !!date && /^\d{2}:\d{2}$/.test(start) && hours >= 1 && hours <= 24;

  const choosePeriod = (p: Period) => {
    setPeriod(p);
    setStart((p === 'day' ? group?.dayStart : group?.nightStart) ?? (p === 'day' ? '07:00' : '19:00'));
  };
  const submit = () =>
    void run(async () => {
      const r = await addPersonalExtra(groupId, { date, period, startTime: start, hours });
      if (!r.ok) return void toast.error(r.error ?? 'Não foi possível marcar o extra.');
      toast.success('Extra marcado');
      onDone();
    });

  return (
    <>
      <div className="flex flex-col gap-4">
        {schedules.length > 1 ? (
          <SegmentedControl
            variant="chips"
            label="Escala"
            value={groupId}
            onChange={setGroupId}
            options={schedules.map((g) => ({ value: g.id, label: g.name, dotColor: groupColorVars(g.color).strong }))}
          />
        ) : null}
        <FormField label="Dia" inputProps={{ type: 'date', value: date, onChange: (e) => setDate(e.target.value) }} />
        <SegmentedControl
          label="Turno"
          value={period}
          onChange={choosePeriod}
          options={[
            { value: 'day', label: 'Diurno' },
            { value: 'night', label: 'Noturno' },
          ]}
        />
        <FormField
          label="Começa às"
          classNames={{ input: 'w-36 num' }}
          inputProps={{ type: 'time', value: start, onChange: (e) => setStart(e.target.value) }}
        />
        <SegmentedControl
          variant="chips"
          label="Duração"
          value={String(hours)}
          onChange={(v) => setHours(Number(v))}
          options={HOURS.map((h) => ({ value: String(h), label: `${h}h` }))}
        />
        {ready ? (
          <p data-slot="personal-extra-summary" className="text-sm text-muted-foreground num">
            Extra das {hhmmLabel(start)} às {hhmmLabel(endOf(start, hours))}.
          </p>
        ) : null}
      </div>
      <DialogFooter>
        <Button className="h-11" disabled={busy || !ready} onClick={submit}>
          <CalendarPlus aria-hidden /> Marcar extra
        </Button>
      </DialogFooter>
    </>
  );
}

/** Plantão extra avulso numa escala pessoal (P-09): direto, sem pedido; só a pessoa vê e ninguém é avisado. */
export function PersonalExtraDialog({ open, onOpenChange, date, className }: PersonalExtraDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="personal-extra-dialog" className={className}>
        <DialogHeader>
          <DialogTitle>Marcar extra</DialogTitle>
          <DialogDescription>
            Um plantão a mais na sua escala pessoal. Entra no seu calendário e nos lembretes; só você vê.
          </DialogDescription>
        </DialogHeader>
        {open ? <ExtraForm date={date} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
