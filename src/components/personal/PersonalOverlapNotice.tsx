'use client';

import { CalendarCheck } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import type { PersonalOverlap } from '@/lib/schedule/personalOverlap';
import { cn } from '@/lib/utils';

export interface PersonalOverlapNoticeProps extends Omit<ComponentProps<'section'>, 'children'> {
  overlap: PersonalOverlap;
  busy?: boolean;
  onEnd: () => void;
  onKeep: () => void;
  classNames?: Partial<Record<'root' | 'actions', string>>;
}

/** Aviso ao entrar num grupo: a escala pessoal X repete plantões do grupo Y. Oferece tirar os próximos plantões da pessoal; nada é feito sozinho. */
export function PersonalOverlapNotice({
  overlap,
  busy,
  onEnd,
  onKeep,
  className,
  classNames,
  ...props
}: PersonalOverlapNoticeProps) {
  const { group, count, teamNames } = overlap;
  return (
    <section
      data-slot="personal-overlap-notice"
      {...props}
      className={cn('tone-warn flex flex-col gap-3 rounded-xl border p-4', classNames?.root, className)}
    >
      <div className="flex items-start gap-2">
        <CalendarCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p className="text-sm">
          Sua escala pessoal <strong>{group.name}</strong> tem {count} {count === 1 ? 'plantão' : 'plantões'} no mesmo
          horário de {teamNames.length === 1 ? 'um grupo' : 'grupos'} ({teamNames.join(', ')}). Para não contar em
          dobro, tire os próximos plantões da escala pessoal: os que já passaram ficam, e o grupo passa a valer.
        </p>
      </div>
      <div className={cn('flex flex-col gap-2 sm:flex-row', classNames?.actions)}>
        <Button className="h-11" disabled={busy} onClick={onEnd}>
          Tirar próximos plantões
        </Button>
        <Button variant="outline" className="h-11" disabled={busy} onClick={onKeep}>
          Manter as duas
        </Button>
      </div>
    </section>
  );
}
