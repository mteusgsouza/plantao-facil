'use client';

import { parseISO } from 'date-fns';
import { AlertTriangle, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { doubleSpan } from '@/components/shift/DoubleInfo';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatShiftWhen } from '@/lib/format';
import { doubleHoursLabel, previewDouble } from '@/lib/schedule/doubles';
import { isAvailable } from '@/lib/schedule/availability';
import { groupById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

/** Convites de plantão extra pendentes do usuário atual (com vaga e no futuro). */
export function ExtraInvites() {
  const { state, now, currentUserId, respondExtra } = useMockStore();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const items = state.extras.flatMap((ex) => {
    const mine = ex.invites.find((i) => i.userId === currentUserId);
    if (!mine || mine.status !== 'pending' || parseISO(ex.startsAt) <= now) return [];
    const taken = ex.invites.filter((i) => i.status === 'accepted').length;
    if (taken >= ex.slots) return [];
    return [{ ex, left: ex.slots - taken }];
  });
  if (!items.length) return null;

  const accept = (exId: string) => {
    const res = respondExtra(exId, currentUserId, 'accepted');
    if (res.ok) toast.success('Extra aceito. Ele já está no seu calendário.');
    else toast.error(res.error ?? 'Não foi possível aceitar este extra.');
  };

  return (
    <>
      {items.map(({ ex, left }) => {
        const g = groupById(state, ex.groupId);
        const av = isAvailable(currentUserId, ex.startsAt, ex.endsAt, state, g?.minRestHours ?? 11);
        const dbl = av.ok && av.warnings?.includes('double')
          ? previewDouble(state.shifts, { groupId: ex.groupId, assignedUserId: currentUserId, startsAt: ex.startsAt, endsAt: ex.endsAt, period: ex.period })
          : undefined;
        const label = dbl ? `dobra de ${doubleHoursLabel(dbl.hours)}` : '';
        return (
          <div key={ex.id} className={cn('rounded-xl border p-3 text-sm', TONES.extra.soft)}>
            <p className="flex items-center gap-1.5 font-semibold">
              <Plus className="size-4" aria-hidden /> Convite de plantão extra
            </p>
            <p className="mt-1">
              {g?.name} · <span className="num">{formatShiftWhen(ex.startsAt, ex.endsAt)}</span> ·{' '}
              {left} de {ex.slots} {ex.slots === 1 ? 'vaga restante' : 'vagas restantes'}
            </p>
            {ex.note ? <p className="mt-1 opacity-90">“{ex.note}”</p> : null}
            {!av.ok ? <p className="mt-1 font-medium">Você tem conflito nesse horário.</p> : null}
            {dbl ? (
              <p className="mt-2 flex items-start gap-1.5 rounded-lg border px-2.5 py-2 font-medium tone-warn">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>Aceitar gera uma {label} (<span className="num">{doubleSpan(dbl)}</span>)</span>
              </p>
            ) : null}
            <div className="mt-2 flex gap-2">
              <Button className="h-11 flex-1" disabled={!av.ok} onClick={() => (dbl ? setConfirmId(ex.id) : accept(ex.id))}>
                Aceitar
              </Button>
              <Button
                variant="outline"
                className="h-11 flex-1"
                onClick={() => {
                  respondExtra(ex.id, currentUserId, 'declined');
                  toast('Convite recusado.');
                }}
              >
                Recusar
              </Button>
            </div>
            <Dialog open={confirmId === ex.id} onOpenChange={(o) => !o && setConfirmId(null)}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Confirmar {label}?</DialogTitle>
                  <DialogDescription>
                    Você ficará {dbl ? doubleHoursLabel(dbl.hours) : ''} seguidas em plantão:{' '}
                    <span className="num font-medium">{dbl ? doubleSpan(dbl) : ''}</span> ({g?.name}, extra{' '}
                    {ex.period === 'day' ? 'diurno' : 'noturno'} emendado ao seu plantão).
                  </DialogDescription>
                </DialogHeader>
                <p className="rounded-lg border px-3 py-2 text-sm tone-warn">
                  Planeje o descanso antes e depois: dobras longas exigem sono e alimentação adequados.
                </p>
                <DialogFooter>
                  <Button variant="outline" className="h-11" onClick={() => setConfirmId(null)}>Voltar</Button>
                  <Button className="h-11" onClick={() => { setConfirmId(null); accept(ex.id); }}>Aceitar dobra</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        );
      })}
    </>
  );
}
