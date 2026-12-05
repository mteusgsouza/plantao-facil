'use client';

import type { ComponentProps } from 'react';
import { firstName, formatRange } from '@/lib/format';
import { groupById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { givenAwayLabel, type GivenAway } from '@/lib/schedule/givenAway';
import { cn } from '@/lib/utils';
import { ShiftChip } from './ShiftChip';

export interface GivenAwayCardProps extends Omit<ComponentProps<'div'>, 'children'> {
  given: GivenAway;
  classNames?: Partial<Record<'root' | 'chip' | 'text' | 'meta', string>>;
}

const NO_CLASSES: NonNullable<GivenAwayCardProps['classNames']> = {};

/** Cartão discreto de um plantão que a pessoa passou adiante ("Trocado com Ana"). Só informa: sem ações. */
export function GivenAwayCard({ given, className, classNames = NO_CLASSES, ...props }: GivenAwayCardProps) {
  const { state } = useMockStore();
  const { shift, toUserId, type } = given;
  const name = firstName(userById(state, toUserId)?.name ?? 'outra pessoa');
  const group = groupById(state, shift.groupId);
  return (
    <div
      data-slot="given-away-card"
      data-state="given-away"
      {...props}
      className={cn(
        'flex items-center gap-3 rounded-xl border border-dashed p-3 text-sm text-muted-foreground',
        classNames.root,
        className,
      )}
    >
      <ShiftChip shift={shift} label="icon" givenAway className={cn('shrink-0', classNames.chip)} />
      <div className={cn('min-w-0 flex-1', classNames.text)}>
        <p className="truncate font-medium">{givenAwayLabel(type, name)}</p>
        <p className={cn('truncate text-xs', classNames.meta)}>
          {group?.name ? `${group.name} · ` : ''}
          <span className="num">{formatRange(shift.startsAt, shift.endsAt)}</span>
        </p>
      </div>
    </div>
  );
}
