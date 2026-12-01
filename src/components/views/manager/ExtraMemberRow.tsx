import type { ComponentProps } from 'react';
import { SelectableRow } from '@/components/common/SelectableRow';
import { UserAvatar } from '@/components/common/UserAvatar';
import type { ExtraCandidate } from './extra-utils';

export interface ExtraMemberRowProps extends Omit<ComponentProps<'li'>, 'children' | 'onChange'> {
  candidate: Pick<ExtraCandidate, 'user' | 'count' | 'doubleText'>;
  checked: boolean;
  onPick: (userId: string) => void;
}

/** Linha selecionável de um membro a convidar para o extra. */
export function ExtraMemberRow({ candidate, checked, onPick, className, ...props }: ExtraMemberRowProps) {
  const { user, count, doubleText } = candidate;
  return (
    <li data-slot="extra-member-row" data-selected={checked || undefined} {...props} className={className}>
      <SelectableRow
        checked={checked}
        onCheckedChange={() => onPick(user.id)}
        media={<UserAvatar user={user} size="sm" />}
        title={user.name}
        subtitle={doubleText ? <span className="num">{doubleText}</span> : undefined}
        meta={
          <span className="num">
            {count} {count === 1 ? 'plantão' : 'plantões'} no mês
          </span>
        }
      />
    </li>
  );
}
