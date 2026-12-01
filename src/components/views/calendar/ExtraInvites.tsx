'use client';

import { parseISO } from 'date-fns';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { formatShiftWhen } from '@/lib/format';
import { isAvailable } from '@/lib/schedule/availability';
import { groupById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

/** Convites de plantão extra pendentes do usuário atual (com vaga e no futuro). */
export function ExtraInvites() {
  const { state, now, currentUserId, respondExtra } = useMockStore();
  const items = state.extras.flatMap((ex) => {
    const mine = ex.invites.find((i) => i.userId === currentUserId);
    if (!mine || mine.status !== 'pending' || parseISO(ex.startsAt) <= now) return [];
    const taken = ex.invites.filter((i) => i.status === 'accepted').length;
    if (taken >= ex.slots) return [];
    return [{ ex, left: ex.slots - taken }];
  });
  if (!items.length) return null;

  return (
    <>
      {items.map(({ ex, left }) => {
        const g = groupById(state, ex.groupId);
        const av = isAvailable(currentUserId, ex.startsAt, ex.endsAt, state, g?.minRestHours ?? 11);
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
            <div className="mt-2 flex gap-2">
              <Button
                className="h-11 flex-1"
                disabled={!av.ok}
                onClick={() => {
                  const res = respondExtra(ex.id, currentUserId, 'accepted');
                  if (res.ok) toast.success('Extra aceito. Ele já está no seu calendário.');
                  else toast.error(res.error ?? 'Não foi possível aceitar este extra.');
                }}
              >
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
          </div>
        );
      })}
    </>
  );
}
