'use client';

import { parseISO } from 'date-fns';
import { useMockStore } from '@/lib/mock/store';
import { cn } from '@/lib/utils';
import { ExtraInviteCard } from './ExtraInviteCard';

/** Convites de plantão extra pendentes do usuário atual (com vaga e no futuro). */
export function ExtraInvites({ className, ...props }: React.ComponentProps<'div'>) {
  const { state, now, currentUserId } = useMockStore();
  const items = state.extras.flatMap((ex) => {
    const mine = ex.invites.find((i) => i.userId === currentUserId);
    if (!mine || mine.status !== 'pending' || parseISO(ex.startsAt) <= now) return [];
    const taken = ex.invites.filter((i) => i.status === 'accepted').length;
    if (taken >= ex.slots) return [];
    return [{ ex, left: ex.slots - taken }];
  });
  if (!items.length) return null;

  return (
    <div data-slot="extra-invites" {...props} className={cn('contents', className)}>
      {items.map(({ ex, left }) => (
        <ExtraInviteCard key={ex.id} ex={ex} left={left} />
      ))}
    </div>
  );
}
