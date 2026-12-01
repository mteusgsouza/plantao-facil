import type { ComponentProps } from 'react';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { shiftWhen } from '@/lib/format';
import type { Shift } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface OfferedDatesProps extends Omit<ComponentProps<'div'>, 'onChange'> {
  /** Frase acima da lista ("Fulano se oferece para cobrir uma destas datas suas:"). */
  heading: string;
  shifts: Shift[];
  value: string;
  onChange: (id: string) => void;
}

/** Datas oferecidas em contrapartida: o destinatário escolhe uma (rádio). Usado em troca recebida e devolução. */
export function OfferedDates({ heading, shifts, value, onChange, className, ...props }: OfferedDatesProps) {
  return (
    <div data-slot="offered-dates" {...props} className={cn(className)}>
      <div className="mb-1 text-sm font-medium">{heading}</div>
      <RadioGroup value={value} onValueChange={(v) => onChange(String(v))}>
        {shifts.map((s) => (
          <label
            key={s.id}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border bg-background px-3 py-2 hover:bg-muted/50"
          >
            <RadioGroupItem value={s.id} />
            <span className="flex-1 text-sm font-medium num">{shiftWhen(s)}</span>
            <ShiftChip shift={s} label="icon" />
          </label>
        ))}
      </RadioGroup>
    </div>
  );
}
