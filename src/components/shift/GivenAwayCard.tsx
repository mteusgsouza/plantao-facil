'use client';

import Link from 'next/link';
import type { ComponentProps } from 'react';
import { firstName, formatRange } from '@/lib/format';
import { groupById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { counterpartName, isContactUserId } from '@/lib/personal/contacts';
import { givenAwayLabel, type GivenAway } from '@/lib/schedule/givenAway';
import { cn } from '@/lib/utils';
import { ShiftChip } from './ShiftChip';

export interface GivenAwayCardProps extends Omit<ComponentProps<'div'>, 'children'> {
  given: GivenAway;
  classNames?: Partial<Record<'root' | 'chip' | 'text' | 'meta', string>>;
}

const NO_CLASSES: NonNullable<GivenAwayCardProps['classNames']> = {};

/**
 * Cartão discreto de um plantão que a pessoa passou adiante ("Trocado com Ana"). Só informa; na escala pessoal (P-09)
 * leva ao detalhe, onde a própria pessoa desfaz a troca que registrou.
 */
export function GivenAwayCard({ given, className, classNames = NO_CLASSES, ...props }: GivenAwayCardProps) {
  const { state } = useMockStore();
  const { shift, toUserId, type } = given;
  const contact = isContactUserId(toUserId);
  const name = contact ? counterpartName(state, toUserId) : firstName(counterpartName(state, toUserId));
  const group = groupById(state, shift.groupId);
  return (
    <div
      data-slot="given-away-card"
      data-state="given-away"
      data-personal={group?.personal ? 'true' : undefined}
      {...props}
      className={cn(
        'relative flex items-center gap-3 rounded-xl border border-dashed p-3 text-sm text-muted-foreground',
        classNames.root,
        className,
      )}
    >
      <ShiftChip shift={shift} label="icon" givenAway className={cn('shrink-0', classNames.chip)} />
      <div className={cn('min-w-0 flex-1', classNames.text)}>
        <p className="truncate font-medium">
          {group?.personal ? (
            <Link href={`/plantao/${shift.id}`} className="after:absolute after:inset-0">
              {givenAwayLabel(type, name)}
            </Link>
          ) : (
            givenAwayLabel(type, name)
          )}
        </p>
        <p className={cn('truncate text-xs', classNames.meta)}>
          {group?.name ? `${group.name} · ` : ''}
          <span className="num">{formatRange(shift.startsAt, shift.endsAt)}</span>
        </p>
      </div>
    </div>
  );
}
