'use client';

import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { formatRange } from '@/lib/format';
import { groupById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { counterpartShortName, isUnnamedCounterpart } from '@/lib/personal/contacts';
import { personalSwapOf, swapOtherSide } from '@/lib/personal/swaps';
import { givenAwayLabel, type GivenAway } from '@/lib/schedule/givenAway';
import { cn } from '@/lib/utils';
import { ShiftChip } from './ShiftChip';

export interface GivenAwayCardProps extends Omit<ComponentProps<'div'>, 'children'> {
  given: GivenAway;
  /** Ação no canto do cartão (ex.: "Desfazer"). */
  action?: ReactNode;
  classNames?: Partial<Record<'root' | 'chip' | 'text' | 'meta' | 'action', string>>;
}

const NO_CLASSES: NonNullable<GivenAwayCardProps['classNames']> = {};

/**
 * Cartão discreto de um plantão que a pessoa passou adiante ("Trocado com Ana"). Só informa; na escala pessoal (P-09)
 * diz quando ela paga e leva ao detalhe da troca que ela registrou.
 */
export function GivenAwayCard({ given, action, className, classNames = NO_CLASSES, ...props }: GivenAwayCardProps) {
  const { state } = useMockStore();
  const { shift, toUserId, type } = given;
  const name = isUnnamedCounterpart(state, toUserId) ? undefined : counterpartShortName(state, toUserId);
  const group = groupById(state, shift.groupId);
  const swap = personalSwapOf(state, shift.id);
  const payback = swap ? swapOtherSide(state, swap) : undefined;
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
        {payback ? <p className={cn('text-xs num', classNames.meta)}>{payback}</p> : null}
      </div>
      {action ? (
        <div data-slot="given-away-action" className={cn('relative z-10 shrink-0', classNames.action)}>
          {action}
        </div>
      ) : null}
    </div>
  );
}
