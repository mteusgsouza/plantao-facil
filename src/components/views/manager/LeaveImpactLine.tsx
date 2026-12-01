import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { ComponentProps } from 'react';
import { StaffingCount } from '@/components/staffing/StaffingCount';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { buttonVariants } from '@/components/ui/button';
import { formatDayShort, periodLabel } from '@/lib/format';
import type { LeaveImpact } from '@/lib/mock/requestSelectors';
import { cn } from '@/lib/utils';
import { extraLinkFor } from './request-utils';

export interface LeaveImpactLineProps extends Omit<ComponentProps<'div'>, 'children'> {
  impact: LeaveImpact;
  groupName?: string;
  /** Mostra o atalho "Convocar extra" quando o turno está/ficaria abaixo do mínimo. */
  showExtraLink?: boolean;
}

/** "UTI · qui 03/12 diurno: 3/3 → 2/3 — ficaria abaixo do mínimo", com os selos de lotação antes e depois. */
export function LeaveImpactLine({
  impact,
  groupName,
  showExtraLink = false,
  className,
  ...props
}: LeaveImpactLineProps) {
  const { shift, before, after, belowMin } = impact;
  return (
    <div
      data-slot="leave-impact-line"
      data-below-min={belowMin ? '' : undefined}
      {...props}
      className={cn('rounded-lg border bg-background p-2.5 text-sm', className)}
    >
      <div className="flex items-center gap-2">
        <ShiftChip shift={shift} label="icon" />
        <span className="font-medium num">
          {groupName ? `${groupName} · ` : ''}
          {formatDayShort(shift.startsAt)} {periodLabel(shift.period).toLowerCase()}
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <StaffingCount slot={before} manager />
        <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
        <StaffingCount slot={after} manager />
      </div>
      {belowMin ? (
        <p className="mt-1.5 text-xs font-medium text-warn-fg">Ficaria abaixo do mínimo ({after.min})</p>
      ) : null}
      {showExtraLink ? (
        <Link
          href={extraLinkFor(shift.startsAt, shift.period)}
          className={cn(buttonVariants({ variant: 'outline' }), 'mt-2 h-11 w-full')}
        >
          Convocar extra para este turno
        </Link>
      ) : null}
    </div>
  );
}
