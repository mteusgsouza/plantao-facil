'use client';

import type { ComponentProps } from 'react';
import { SelectableRow } from '@/components/common/SelectableRow';
import { formatShiftWhen } from '@/lib/format';
import type { Shift } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface SwapShiftPickerProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  shifts: Shift[];
  value?: string;
  onChange: (shiftId: string) => void;
  /** Nome da escala de cada plantão (mostrado quando há mais de uma escala pessoal). */
  scheduleName?: (shift: Shift) => string | undefined;
  classNames?: Partial<Record<'root' | 'row', string>>;
}

/** Escolha de qual plantão pessoal a pessoa passou adiante na troca (uma só). */
export function SwapShiftPicker({
  shifts,
  value,
  onChange,
  scheduleName,
  className,
  classNames,
  ...props
}: SwapShiftPickerProps) {
  return (
    <div
      data-slot="swap-shift-picker"
      role="radiogroup"
      aria-label="Plantão que você passou adiante"
      {...props}
      className={cn('flex max-h-60 flex-col gap-2 overflow-y-auto', className, classNames?.root)}
    >
      {shifts.map((s) => (
        <SelectableRow
          key={s.id}
          mode="radio"
          className={classNames?.row}
          checked={s.id === value}
          onCheckedChange={() => onChange(s.id)}
          title={<span className="num">{formatShiftWhen(s.startsAt, s.endsAt)}</span>}
          subtitle={scheduleName?.(s)}
        />
      ))}
    </div>
  );
}
