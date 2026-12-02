import { UserPlus } from 'lucide-react';
import type { ComponentProps } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { cn } from '@/lib/utils';
import type { ExtraCandidate } from './extra-utils';
import { ExtraMemberRow } from './ExtraMemberRow';

export interface FreeMembersListProps extends Omit<ComponentProps<'div'>, 'children'> {
  members: ExtraCandidate[];
  /** Quantas pessoas disponíveis para emendar existem (muda o texto do estado vazio). */
  doubleCount: number;
  picked: string[];
  onPick: (userId: string) => void;
}

/** "De folga": quem tem menos plantões no mês aparece primeiro. */
export function FreeMembersList({ members, doubleCount, picked, onPick, className, ...props }: FreeMembersListProps) {
  return (
    <div data-slot="free-members-list" {...props} className={cn(className)}>
      <h2 className="mb-1 font-display text-base font-semibold">De folga</h2>
      <p className="mb-2 text-xs text-muted-foreground">
        Quem tem menos plantões no mês aparece primeiro, para equilibrar a carga.
      </p>
      {members.length === 0 ? (
        <EmptyState
          icon={UserPlus}
          title="Ninguém de folga"
          description={
            doubleCount ? 'Há pessoas que podem emendar plantões, logo abaixo.' : 'Tente outro dia ou turno.'
          }
        />
      ) : (
        <ul className="space-y-2">
          {members.map((m) => (
            <ExtraMemberRow key={m.user.id} candidate={m} checked={picked.includes(m.user.id)} onPick={onPick} />
          ))}
        </ul>
      )}
    </div>
  );
}
