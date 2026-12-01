'use client';

import { ChevronDown, Zap } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import type { ExtraCandidate } from './extra-utils';
import { ExtraMemberRow } from './ExtraMemberRow';

export interface DoubleCandidatesListProps extends Omit<ComponentProps<'div'>, 'children'> {
  members: ExtraCandidate[];
  picked: string[];
  onPick: (userId: string) => void;
}

/** "Podem emendar plantões": seção recolhível; o extra emenda com um plantão já escalado. */
export function DoubleCandidatesList({ members, picked, onPick, className, ...props }: DoubleCandidatesListProps) {
  const [open, setOpen] = useState(false);
  return (
    <div data-slot="double-candidates-list" data-state={open ? 'open' : 'closed'} {...props} className={cn(className)}>
      <button
        type="button"
        aria-expanded={open}
        disabled={members.length === 0}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full items-center gap-2 rounded-xl border bg-card px-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
      >
        <Zap className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="flex-1 font-display text-base font-semibold">
          Podem emendar plantões{' '}
          <span className="text-sm font-normal text-muted-foreground num">({members.length})</span>
        </span>
        <ChevronDown className={cn('size-4 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && members.length ? (
        <>
          <p className="mt-2 mb-2 text-xs text-muted-foreground">
            O extra emenda com um plantão já escalado: a pessoa ficaria em plantão contínuo. Convide só se fizer
            sentido.
          </p>
          <ul className="space-y-2">
            {members.map((m) => (
              <ExtraMemberRow key={m.user.id} candidate={m} checked={picked.includes(m.user.id)} onPick={onPick} />
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
