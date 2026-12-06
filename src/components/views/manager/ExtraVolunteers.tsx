'use client';

import { Check } from 'lucide-react';
import type { ComponentProps } from 'react';
import { toast } from 'sonner';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Button } from '@/components/ui/button';
import { volunteersFor } from '@/lib/mock/requestSelectors';
import { userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { Period } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface ExtraVolunteersProps extends Omit<ComponentProps<'section'>, 'children'> {
  groupId: string;
  /** yyyy-MM-dd */
  date: string;
  period: Period;
}

/** "Se ofereceram para este turno": quem tem oferta pendente para o dia/turno, com aprovação direta. */
export function ExtraVolunteers({ groupId, date, period, className, ...props }: ExtraVolunteersProps) {
  const { state, decideExtraOffer } = useMockStore();
  const slot = { date, period };
  const offers = volunteersFor(state, groupId, slot);
  if (offers.length === 0) return null;

  return (
    <section
      data-slot="extra-volunteers"
      aria-label="Se ofereceram para este turno"
      {...props}
      className={cn('rounded-xl border border-extra-border bg-extra-soft p-3', className)}
    >
      <h2 className="mb-2 font-display text-base font-semibold text-extra-fg">Se ofereceram para este turno</h2>
      <ul className="space-y-2">
        {offers.map((o) => {
          const user = userById(state, o.userId);
          const others = o.slots.length - 1;
          return (
            <li key={o.id} className="flex items-center gap-3 rounded-lg border bg-card p-2.5">
              <UserAvatar user={user} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{user?.name}</p>
                <p className="text-xs text-muted-foreground">
                  {others > 0 ? `Oferece também mais ${others} ${others === 1 ? 'turno' : 'turnos'}` : 'Só este turno'}
                  {o.note ? ` · “${o.note}”` : ''}
                </p>
              </div>
              <Button
                className="h-11 px-3"
                onClick={async () => {
                  const r = await decideExtraOffer(o.id, { approvedSlots: [slot] });
                  if (r.ok) toast.success(`${user?.name ?? 'Membro'} aprovado para este turno.`);
                  else toast.error(r.error);
                }}
              >
                <Check aria-hidden /> Aprovar
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
