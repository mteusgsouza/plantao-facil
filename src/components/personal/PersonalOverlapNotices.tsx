'use client';

import { useState, type ComponentProps } from 'react';
import { toast } from 'sonner';
import { useMockStore } from '@/lib/mock/store';
import { personalOverlaps } from '@/lib/schedule/personalOverlap';
import { useBusy } from '@/lib/ui/useBusy';
import { cn } from '@/lib/utils';
import { PersonalOverlapNotice } from './PersonalOverlapNotice';

/** Avisos "sua escala pessoal repete um grupo" (P-09). "Tirar próximos plantões" encerra a pessoal no banco; "Manter" só esconde nesta visita. */
export function PersonalOverlapNotices({ className, ...props }: Omit<ComponentProps<'div'>, 'children'>) {
  const { state, now, currentUserId, endPersonalSchedule } = useMockStore();
  const { busy, run } = useBusy();
  const [kept, setKept] = useState<string[]>([]);
  const overlaps = personalOverlaps(state, currentUserId, now).filter((o) => !kept.includes(o.group.id));
  if (!overlaps.length) return null;
  return (
    <div data-slot="personal-overlap-notices" {...props} className={cn('flex flex-col gap-3', className)}>
      {overlaps.map((o) => (
        <PersonalOverlapNotice
          key={o.group.id}
          overlap={o}
          busy={busy}
          onKeep={() => setKept((k) => [...k, o.group.id])}
          onEnd={() =>
            void run(async () => {
              const r = await endPersonalSchedule(o.group.id);
              if (r.ok) toast.success('Próximos plantões tirados');
              else toast.error(r.error ?? 'Não foi possível tirar os plantões.');
            })
          }
        />
      ))}
    </div>
  );
}
