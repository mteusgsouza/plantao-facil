import { Check, Search, Users } from 'lucide-react';
import type { ComponentProps } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Input } from '@/components/ui/input';
import type { User } from '@/lib/types';
import { cn } from '@/lib/utils';
import { SwapStepTitle } from './SwapStepTitle';

export interface SwapColleagueStepProps extends Omit<ComponentProps<'section'>, 'children'> {
  members: { user: User; available: boolean }[];
  groupName?: string;
  targetId: string | null;
  query: string;
  onQueryChange: (q: string) => void;
  onChoose: (id: string) => void;
}

/** Passo 2: escolher o colega. */
export function SwapColleagueStep({
  members,
  groupName,
  targetId,
  query,
  onQueryChange,
  onChoose,
  className,
  ...props
}: SwapColleagueStepProps) {
  return (
    <section data-slot="swap-colleague-step" {...props} className={cn(className)}>
      <SwapStepTitle n={2}>Colega</SwapStepTitle>
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Buscar por nome"
          className="h-11 pl-9"
          aria-label="Buscar colega"
        />
      </div>
      {members.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Ninguém encontrado"
          description={`Nenhum colega em ${groupName ?? 'grupo'} com esse nome.`}
        />
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {members.map(({ user, available }) => {
            const selected = targetId === user.id;
            return (
              <li key={user.id}>
                <button
                  type="button"
                  disabled={!available}
                  aria-pressed={selected}
                  data-selected={selected || undefined}
                  onClick={() => onChoose(user.id)}
                  className={cn(
                    'flex min-h-14 w-full items-center gap-3 rounded-xl border bg-card p-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    available ? 'hover:bg-muted/50' : 'cursor-not-allowed opacity-60',
                    selected && 'border-primary ring-2 ring-primary/40',
                  )}
                >
                  <UserAvatar user={user} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{user.name}</span>
                    <span className={cn('text-xs', available ? 'text-ok-fg' : 'text-muted-foreground')}>
                      {available ? 'Disponível nesse dia' : 'Indisponível'}
                    </span>
                  </span>
                  {selected ? <Check className="size-5 text-primary" aria-hidden /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
